import { Router } from "express";
import { z } from "zod";
import { db } from "./db";
import { requireAuth, requireRoles, type AuthRequest } from "./auth-middleware";

const router = Router();

async function writeAudit(
  actorId: string | undefined,
  action: string,
  entity: string,
  entityId: string,
) {
  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, $2, $3, $4)`,
    [actorId ?? null, action, entity, entityId],
  );
}

router.get("/shipments", requireAuth, async (req: AuthRequest, res) => {
  const fieldOnly = req.user?.role === "field_employee";

  const result = await db.query(
    `
    SELECT
      s.*,
      se.sensor_code,
      se.battery_percentage,
      se.signal_strength,
      se.status AS sensor_status
    FROM shipments s
    LEFT JOIN sensors se ON se.shipment_id = s.id
    WHERE ($1::boolean = false OR s.assigned_to = $2::uuid)
    ORDER BY s.created_at DESC
    `,
    [fieldOnly, req.user?.id ?? null],
  );

  return res.json({ shipments: result.rows });
});

router.get("/shipments/:id", requireAuth, async (req: AuthRequest, res) => {
  const fieldOnly = req.user?.role === "field_employee";

  const result = await db.query(
    `
    SELECT
      s.*,
      se.sensor_code,
      se.battery_percentage,
      se.signal_strength,
      se.status AS sensor_status
    FROM shipments s
    LEFT JOIN sensors se ON se.shipment_id = s.id
    WHERE (s.id = $1 OR s.tracking_code = $1)
      AND ($2::boolean = false OR s.assigned_to = $3::uuid)
    `,
    [req.params.id, fieldOnly, req.user?.id ?? null],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  return res.json({ shipment: result.rows[0] });
});

router.post("/shipments", requireAuth, requireRoles("operations_admin", "operations_manager"), async (req, res) => {
  const schema = z.object({
    trackingCode: z.string().min(3),
    productName: z.string().min(2),
    productCategory: z.string().min(2),
    source: z.string().min(2),
    destination: z.string().min(2),
    minTemperature: z.number(),
    maxTemperature: z.number(),
    eta: z.string().datetime().optional(),
    sensorId: z.string().min(3).nullable().optional(),
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid shipment data",
      details: parsed.error.flatten(),
    });
  }

  const data = parsed.data;

  try {
    if (data.sensorId) {
      const sensor = await db.query(
        `SELECT id, shipment_id FROM sensors WHERE sensor_code = $1`,
        [data.sensorId],
      );

      if (!sensor.rows[0]) {
        return res.status(400).json({ error: "Selected sensor not found" });
      }

      if (sensor.rows[0].shipment_id) {
        return res.status(409).json({ error: "Selected sensor is already assigned" });
      }
    }

    const result = await db.query(
      `
      INSERT INTO shipments (
        tracking_code, product_name, product_category,
        source, destination, min_temperature, max_temperature, eta
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
      `,
      [
        data.trackingCode,
        data.productName,
        data.productCategory,
        data.source,
        data.destination,
        data.minTemperature,
        data.maxTemperature,
        data.eta ?? null,
      ],
    );

    const shipment = result.rows[0];

    await writeAudit(req.user?.id, "Shipment created", "shipment", shipment.tracking_code);

    if (data.sensorId) {
      await db.query(
        `UPDATE sensors SET shipment_id = $1 WHERE sensor_code = $2`,
        [shipment.id, data.sensorId],
      );
    }

    return res.status(201).json({ shipment });
  } catch (error) {
    console.error("Create shipment error:", error);
    return res.status(500).json({ error: "Could not create shipment" });
  }
});

router.get("/sensors", requireAuth, async (req: AuthRequest, res) => {
  const fieldOnly = req.user?.role === "field_employee";

  const result = await db.query(
    `
    SELECT
      se.*,
      s.tracking_code,
      s.product_name,
      s.source,
      s.destination
    FROM sensors se
    LEFT JOIN shipments s ON s.id = se.shipment_id
    WHERE ($1::boolean = false OR s.assigned_to = $2::uuid)
    ORDER BY se.created_at DESC
    `,
    [fieldOnly, req.user?.id ?? null],
  );

  return res.json({ sensors: result.rows });
});

router.get("/alerts", requireAuth, async (req: AuthRequest, res) => {
  const fieldOnly = req.user?.role === "field_employee";

  const result = await db.query(
    `
    SELECT
      a.*,
      s.tracking_code,
      s.product_name,
      se.sensor_code
    FROM alerts a
    LEFT JOIN shipments s ON s.id = a.shipment_id
    LEFT JOIN sensors se ON se.id = a.sensor_id
    WHERE ($1::boolean = false OR s.assigned_to = $2::uuid)
    ORDER BY
      CASE WHEN a.status = 'open' THEN 0 ELSE 1 END,
      a.created_at DESC
    `,
    [fieldOnly, req.user?.id ?? null],
  );

  return res.json({ alerts: result.rows });
});

router.patch("/alerts/:id/status", requireAuth, requireRoles("operations_admin", "operations_manager", "field_employee"), async (req, res) => {
  const schema = z.object({
    status: z.enum(["open", "acknowledged", "resolved"]),
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid alert status" });
  }

  const result = await db.query(
    `
    UPDATE alerts
    SET
      status = $1::varchar,
      acknowledged_at = CASE
        WHEN $1::varchar = 'acknowledged' THEN NOW()
        ELSE acknowledged_at
      END,
      resolved_at = CASE
        WHEN $1::varchar = 'resolved' THEN NOW()
        ELSE resolved_at
      END
    WHERE id = $2::uuid
    RETURNING *
    `,
    [parsed.data.status, req.params.id],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Alert not found" });
  }

  return res.json({ alert: result.rows[0] });
});


router.get("/shipments/:id/readings", requireAuth, async (req: AuthRequest, res) => {
  const fieldOnly = req.user?.role === "field_employee";

  const result = await db.query(
    `
    SELECT
      sr.temperature,
      sr.humidity,
      sr.recorded_at,
      s.min_temperature,
      s.max_temperature
    FROM sensor_readings sr
    JOIN shipments s ON s.id = sr.shipment_id
    WHERE (s.id::text = $1 OR s.tracking_code = $1)
      AND ($2::boolean = false OR s.assigned_to = $3::uuid)
    ORDER BY sr.recorded_at ASC
    `,
    [req.params.id, fieldOnly, req.user?.id ?? null],
  );

  return res.json({ readings: result.rows });
});

router.patch("/shipments/:id/status", requireAuth, requireRoles("operations_admin", "operations_manager", "field_employee"), async (req, res) => {
  const schema = z.object({
    status: z.enum(["created", "picked_up", "in_transit", "at_risk", "delivered", "delayed"]),
  });

  const parsed = schema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid shipment status" });
  }

  const result = await db.query(
    `
    UPDATE shipments
    SET status = $1::varchar, updated_at = NOW()
    WHERE tracking_code = $2 OR id::text = $2
    RETURNING *
    `,
    [parsed.data.status, req.params.id],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  await writeAudit(req.user?.id, `Shipment status changed to ${parsed.data.status}`, "shipment", result.rows[0].tracking_code);

  if (parsed.data.status === "delivered") {
    await db.query(
      `UPDATE sensors SET shipment_id = NULL WHERE shipment_id = $1`,
      [result.rows[0].id],
    );
  }

  return res.json({ shipment: result.rows[0] });
});

router.delete("/shipments/:id", requireAuth, requireRoles("operations_admin"), async (req, res) => {
  const shipment = await db.query(
    `SELECT id FROM shipments WHERE tracking_code = $1 OR id::text = $1`,
    [req.params.id],
  );

  if (!shipment.rows[0]) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  await db.query(
    `UPDATE sensors SET shipment_id = NULL WHERE shipment_id = $1`,
    [shipment.rows[0].id],
  );

  await db.query(
    `DELETE FROM shipments WHERE id = $1`,
    [shipment.rows[0].id],
  );

  await writeAudit(req.user?.id, "Shipment deleted", "shipment", String(req.params.id));

  return res.json({ success: true });
});
router.patch("/shipments/assign", requireAuth, requireRoles("operations_admin", "operations_manager"), async (req, res) => {
  const schema = z.object({
    userId: z.string().uuid(),
    shipmentIds: z.array(z.string()),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid assignment data" });
  }

  const { userId, shipmentIds } = parsed.data;

  await db.query(
    `UPDATE shipments
     SET assigned_to = NULL
     WHERE assigned_to = $1 AND status <> 'delivered'`,
    [userId],
  );

  for (const shipmentId of shipmentIds) {
    await db.query(
      `UPDATE shipments
       SET assigned_to = $1
       WHERE tracking_code = $2 OR id::text = $2`,
      [userId, shipmentId],
    );
  }

  await writeAudit(req.user?.id, "Shipments assigned", "user", userId);

  return res.json({ success: true });
});

router.patch("/shipments/:id/sensor", requireAuth, requireRoles("operations_admin", "operations_manager"), async (req, res) => {
  const schema = z.object({
    sensorId: z.string().min(3),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid sensor data" });
  }

  const shipment = await db.query(
    `SELECT id FROM shipments WHERE tracking_code = $1 OR id::text = $1`,
    [req.params.id],
  );

  if (!shipment.rows[0]) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  const sensor = await db.query(
    `SELECT id, shipment_id FROM sensors WHERE sensor_code = $1`,
    [parsed.data.sensorId],
  );

  if (!sensor.rows[0]) {
    return res.status(404).json({ error: "Sensor not found" });
  }

  if (sensor.rows[0].shipment_id && sensor.rows[0].shipment_id !== shipment.rows[0].id) {
    return res.status(409).json({ error: "Sensor is already assigned" });
  }

  await db.query(
    `UPDATE sensors SET shipment_id = NULL WHERE shipment_id = $1`,
    [shipment.rows[0].id],
  );

  await db.query(
    `UPDATE sensors SET shipment_id = $1 WHERE sensor_code = $2`,
    [shipment.rows[0].id, parsed.data.sensorId],
  );

  await writeAudit(req.user?.id, "Sensor replaced", "shipment", String(req.params.id));

  return res.json({ success: true });
});

router.post("/alerts", requireAuth, requireRoles("operations_admin", "operations_manager", "field_employee"), async (req, res) => {
  const schema = z.object({
    shipmentId: z.string(),
    sensorId: z.string().nullable().optional(),
    message: z.string().min(2),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid alert data" });
  }

  const result = await db.query(
    `INSERT INTO alerts
      (shipment_id, sensor_id, severity, type, message, current_value, allowed_value, status)
     SELECT s.id, se.id, 'warning', 'issue_reported', $3,
            'Reported from the field', 'No open issues', 'open'
     FROM shipments s
     LEFT JOIN sensors se ON se.sensor_code = $2
     WHERE s.tracking_code = $1 OR s.id::text = $1
     RETURNING *`,
    [parsed.data.shipmentId, parsed.data.sensorId ?? null, parsed.data.message],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  await writeAudit(req.user?.id, "Issue reported", "shipment", parsed.data.shipmentId);

  return res.status(201).json({ alert: result.rows[0] });
});

router.post("/sensors", requireAuth, requireRoles("operations_admin", "operations_manager"), async (req, res) => {
  const schema = z.object({
    id: z.string().min(3),
    hubId: z.string().nullable().optional(),
    calibrationIntervalDays: z.number().positive(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid sensor data" });
  }

  const due = new Date(
    Date.now() + parsed.data.calibrationIntervalDays * 86_400_000,
  );

  try {
    const result = await db.query(
      `INSERT INTO sensors
        (sensor_code, hub_id, last_calibrated, calibration_due, last_reading_at, status)
       VALUES ($1, $2, CURRENT_DATE, $3, NOW(), 'online')
       RETURNING *`,
      [parsed.data.id, parsed.data.hubId ?? null, due.toISOString().slice(0, 10)],
    );

    return res.status(201).json({ sensor: result.rows[0] });
  } catch (error: any) {
    if (error?.code === "23505") {
      return res.status(409).json({ error: `A sensor with ID ${parsed.data.id} already exists.` });
    }

    throw error;
  }
});

router.post("/public/shipments/track", async (req, res) => {
  const trackingCode = String(req.body?.trackingCode ?? "").trim().toUpperCase();

  if (!trackingCode) {
    return res.status(400).json({ error: "Tracking code is required" });
  }

  const result = await db.query(
    `SELECT
       tracking_code,
       product_name,
       source,
       destination,
       status,
       current_temperature,
       min_temperature,
       max_temperature,
       eta,
       updated_at
     FROM shipments
     WHERE tracking_code = $1`,
    [trackingCode],
  );

  const shipment = result.rows[0];

  if (!shipment) {
    return res.status(404).json({ error: "Shipment not found" });
  }

  return res.json({
    shipment: {
      trackingCode: shipment.tracking_code,
      product: shipment.product_name,
      origin: shipment.source,
      destination: shipment.destination,
      status: shipment.status,
      currentTemperature: shipment.current_temperature,
      safeRange: {
        min: shipment.min_temperature,
        max: shipment.max_temperature,
      },
      eta: shipment.eta,
      lastUpdated: shipment.updated_at,
    },
  });
});

export default router;
