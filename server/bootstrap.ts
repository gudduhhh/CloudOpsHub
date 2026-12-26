import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { db } from "./src/db";

const files = [
  "schema.sql",
  "002_operations.sql",
  "003_readings.sql",
  "004_unassigned_sensor.sql",
  "005_unassigned_sensor.sql",
  "006_settings_tables.sql",
  "007_production_hardening.sql",
];

for (const file of files) {
  const sql = (await readFile(path.join(import.meta.dir, "database", file), "utf8")).replace(/^\uFEFF/, "");
  await db.query(sql);
}

const email = "gudduhh.yadav@gmail.com";
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || "Guddu@12";
const passwordHash = await bcrypt.hash(password, 12);

await db.query(
  `INSERT INTO users (name, email, password_hash, role)
   VALUES ($1, $2, $3, 'operations_admin')
   ON CONFLICT (email) DO UPDATE
   SET role = 'operations_admin',
       password_hash = EXCLUDED.password_hash,
       updated_at = NOW()`,
  ["Guddu Yadav", email, passwordHash],
);

console.log("Database schema and admin bootstrap completed.");

