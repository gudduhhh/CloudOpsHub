import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { requireAuth, requireRoles, type AuthRequest } from "./auth-middleware";

const router = Router();

router.get("/settings/profile", requireAuth, async (req: AuthRequest, res) => {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, u.role, p.phone, p.avatar_url
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [req.user?.id],
  );

  if (!result.rows[0]) return res.status(404).json({ error: "Profile not found" });
  return res.json({ profile: result.rows[0] });
});

router.patch("/settings/profile", requireAuth, async (req: AuthRequest, res) => {
  const { name, phone, avatarUrl, hubId } = req.body;

  await db.query(
    `UPDATE users SET name = COALESCE($1, name), updated_at = NOW() WHERE id = $2`,
    [name ?? null, req.user?.id],
  );

  await db.query(
    `INSERT INTO profiles (user_id, name, phone, avatar_url, hub_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET
       name = COALESCE(EXCLUDED.name, profiles.name),
       phone = COALESCE(EXCLUDED.phone, profiles.phone),
       avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url),
       updated_at = NOW()`,
    [req.user?.id, name ?? null, phone ?? null, avatarUrl ?? null, hubId ?? null],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Profile updated', 'profile', $2)`,
    [req.user?.id, req.user?.id],
  );

  return res.json({ success: true });
});

router.get("/settings/organization", requireAuth, requireRoles("operations_admin"), async (_req, res) => {
  const result = await db.query(`SELECT * FROM org_settings WHERE id = 1`);
  return res.json({ organization: result.rows[0] });
});

router.patch("/settings/organization", requireAuth, requireRoles("operations_admin"), async (req, res) => {
  const { companyName, timeZone, temperatureUnit, rules, sensorConfig } = req.body;

  const result = await db.query(
    `UPDATE org_settings SET
      company_name = COALESCE($1, company_name),
      time_zone = COALESCE($2, time_zone),
      temperature_unit = COALESCE($3, temperature_unit),
      rules = COALESCE($4, rules),
      sensor_config = COALESCE($5, sensor_config),
      updated_at = NOW()
     WHERE id = 1
     RETURNING *`,
    [
      companyName ?? null,
      timeZone ?? null,
      temperatureUnit ?? null,
      rules ? JSON.stringify(rules) : null,
      sensorConfig ? JSON.stringify(sensorConfig) : null,
    ],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Organization settings updated', 'organization', '1')`,
    [req.user?.id],
  );

  return res.json({ organization: result.rows[0] });
});

router.delete("/settings/invitations/:id", requireAuth, requireRoles("operations_admin"), async (req: AuthRequest, res) => {
  const result = await db.query(
    `DELETE FROM invitations WHERE id = $1 RETURNING id`,
    [req.params.id],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Invitation not found" });
  }

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Invitation cancelled', 'invitation', $2)`,
    [req.user?.id, req.params.id],
  );

  return res.json({ success: true });
});

router.get("/settings/invitations", requireAuth, requireRoles("operations_admin"), async (_req, res) => {
  const result = await db.query(
    `SELECT id, email, role, hub_id, created_at
     FROM invitations
     WHERE used_at IS NULL
     ORDER BY created_at DESC`,
  );

  return res.json({ invitations: result.rows });
});

router.patch("/settings/team/:id", requireAuth, requireRoles("operations_admin"), async (req, res) => {
  const { role, hubId } = req.body;

  const roleMap: Record<string, string> = {
    admin: "operations_admin",
    manager: "operations_manager",
    field: "field_employee",
    viewer: "viewer",
  };

  const dbRole = roleMap[role] ?? role;

  const result = await db.query(
    `UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email, role`,
    [dbRole, req.params.id],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Team member not found" });
  }

  await db.query(
    `INSERT INTO profiles (user_id, hub_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET hub_id = EXCLUDED.hub_id, updated_at = NOW()`,
    [req.params.id, hubId ?? null],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, $2, 'user', $3)`,
    [req.user?.id, `Team member role/hub updated`, String(req.params.id)],
  );

  return res.json({ member: result.rows[0] });
});

router.delete("/settings/team/:id", requireAuth, requireRoles("operations_admin"), async (req: AuthRequest, res) => {
  const memberId = req.params.id;

  await db.query(
    `UPDATE shipments SET assigned_to = NULL WHERE assigned_to = $1`,
    [memberId],
  );

  const result = await db.query(
    `UPDATE users SET is_active = FALSE, updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [memberId],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ error: "Team member not found" });
  }

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Team member removed', 'user', $2)`,
    [req.user?.id, memberId],
  );

  return res.json({ success: true });
});

router.get("/settings/team", requireAuth, requireRoles("operations_admin"), async (_req, res) => {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at,
            p.hub_id
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.is_active = TRUE
     ORDER BY u.created_at DESC`,
  );

  return res.json({ members: result.rows });
});

router.get("/settings/audit", requireAuth, async (_req, res) => {
  const result = await db.query(
    `SELECT a.id, COALESCE(u.name, 'System') AS actor,
            a.action, a.entity, a.entity_id, a.created_at
     FROM audit_log a
     LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT 50`,
  );

  return res.json({ entries: result.rows });
});

router.post("/settings/invitations", requireAuth, requireRoles("operations_admin"), async (req: AuthRequest, res) => {
  const { email, role, hubId } = req.body;

  const roleMap: Record<string, string> = {
    admin: "operations_admin",
    manager: "operations_manager",
    field: "field_employee",
    viewer: "viewer",
  };

  const result = await db.query(
    `INSERT INTO invitations (email, role, hub_id, invited_by)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [String(email).trim().toLowerCase(), roleMap[role] ?? role, hubId ?? null, req.user?.id],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Team invitation created', 'invitation', $2)`,
    [req.user?.id, result.rows[0].id],
  );

  return res.status(201).json({ invitation: result.rows[0] });
});

router.post("/settings/members", requireAuth, requireRoles("operations_admin"), async (req: AuthRequest, res) => {
  const { name, email, password, role, hubId } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "Name, email, password and role are required" });
  }

  const roleMap: Record<string, string> = {
    admin: "operations_admin",
    manager: "operations_manager",
    field: "field_employee",
    viewer: "viewer",
  };

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await db.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, LOWER(TRIM($2)), $3, $4)
     RETURNING id, name, email, role`,
    [name.trim(), email, passwordHash, roleMap[role] ?? role],
  );

  await db.query(
    `INSERT INTO profiles (user_id, hub_id)
     VALUES ($1, $2)`,
    [result.rows[0].id, hubId ?? null],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Team member account created', 'user', $2)`,
    [req.user?.id, result.rows[0].id],
  );

  return res.status(201).json({ member: result.rows[0] });
});

router.get("/notifications", requireAuth, async (_req, res) => {
  const result = await db.query(`
    SELECT
      a.id,
      'alert' AS type,
      CASE
        WHEN a.severity = 'critical' THEN 'Critical shipment alert'
        ELSE 'Shipment warning'
      END AS title,
      a.message,
      a.severity,
      a.shipment_id,
      a.id AS alert_id,
      a.created_at
    FROM alerts a
    WHERE a.status <> 'resolved'
    ORDER BY a.created_at DESC
    LIMIT 30
  `);

  return res.json({ notifications: result.rows });
});

router.post("/notifications/read", requireAuth, async (req: AuthRequest, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];

  for (const id of ids) {
    await db.query(
      `INSERT INTO notification_states (user_id, notification_id, read)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (user_id, notification_id)
       DO UPDATE SET read = TRUE`,
      [req.user?.id, id],
    );
  }

  return res.json({ success: true });
});

router.post("/notifications/clear", requireAuth, async (req: AuthRequest, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];

  for (const id of ids) {
    await db.query(
      `INSERT INTO notification_states (user_id, notification_id, read, cleared)
       VALUES ($1, $2, TRUE, TRUE)
       ON CONFLICT (user_id, notification_id)
       DO UPDATE SET read = TRUE, cleared = TRUE`,
      [req.user?.id, id],
    );
  }

  return res.json({ success: true });
});

router.get("/alerts/unresolved-count", requireAuth, async (_req, res) => {
  const result = await db.query(
    `SELECT COUNT(*)::int AS count FROM alerts WHERE status <> 'resolved'`,
  );

  return res.json({ count: result.rows[0]?.count ?? 0 });
});

export default router;
