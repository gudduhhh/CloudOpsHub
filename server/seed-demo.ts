import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "./src/db";

const existing = await db.query(
  "SELECT 1 FROM shipments WHERE tracking_code = $1 LIMIT 1",
  ["CCG-48207"],
);

if (existing.rowCount && existing.rowCount > 0) {
  console.log("Demo data already exists. Nothing to seed.");
  await db.end();
  process.exit(0);
}

const operationsSql = await readFile(
  path.join(import.meta.dir, "database", "002_operations.sql"),
  "utf8",
);

const readingsSql = await readFile(
  path.join(import.meta.dir, "database", "003_readings.sql"),
  "utf8",
);

await db.query("BEGIN");

try {
  await db.query(operationsSql);
  await db.query(readingsSql);
  await db.query("COMMIT");
  console.log("Demo data seeded successfully.");
} catch (error) {
  await db.query("ROLLBACK");
  console.error("Demo seed failed:", error);
  process.exitCode = 1;
} finally {
  await db.end();
}
