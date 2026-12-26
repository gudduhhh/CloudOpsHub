import "dotenv/config";
import Redis from "ioredis";
import { db } from "./db";

const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

async function collectShipmentHealth() {
  const result = await db.query(`
    SELECT
      COUNT(*) FILTER (
        WHERE status IN ('created', 'picked_up', 'in_transit', 'at_risk', 'delayed')
      )::int AS active_shipments,
      COUNT(*) FILTER (WHERE status = 'at_risk')::int AS at_risk_shipments,
      COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered_shipments
    FROM shipments
  `);

  const alerts = await db.query(`
    SELECT COUNT(*)::int AS open_alerts
    FROM alerts
    WHERE status = 'open'
  `);

  const snapshot = {
    service: "cloudopshub-worker",
    activeShipments: result.rows[0]?.active_shipments ?? 0,
    atRiskShipments: result.rows[0]?.at_risk_shipments ?? 0,
    deliveredShipments: result.rows[0]?.delivered_shipments ?? 0,
    openAlerts: alerts.rows[0]?.open_alerts ?? 0,
    checkedAt: new Date().toISOString(),
  };

  await redis.set(
    "cloudopshub:shipment-health",
    JSON.stringify(snapshot),
    "EX",
    120,
  );

  console.log("Shipment health snapshot published", snapshot);
}

async function run() {
  console.log("CloudOpsHub worker started");

  await collectShipmentHealth();

  setInterval(() => {
    collectShipmentHealth().catch((error) => {
      console.error("Worker health check failed:", error);
    });
  }, 30_000);
}

run().catch((error) => {
  console.error("Worker failed to start:", error);
  process.exit(1);
});

async function shutdown() {
  await redis.quit();
  await db.end();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
