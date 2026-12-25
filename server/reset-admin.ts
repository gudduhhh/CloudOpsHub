import readline from "node:readline";
import bcrypt from "bcryptjs";
import { db } from "./src/db";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Usage: bun run reset-admin -- admin@example.com");
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question: string) =>
  new Promise<string>((resolve) => rl.question(question, resolve));

try {
  const password = await ask("Enter new admin password: ");
  rl.close();

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }

  const user = await db.query(
    `SELECT id, role FROM users WHERE email = $1`,
    [email],
  );

  if (!user.rows[0]) {
    throw new Error("User not found.");
  }

  if (user.rows[0].role !== "operations_admin") {
    throw new Error("This account is not an Operations Admin.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await db.query(
    `UPDATE users
     SET password_hash = $1,
         password_changed_at = NOW(),
         updated_at = NOW()
     WHERE id = $2`,
    [passwordHash, user.rows[0].id],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Admin password reset from recovery CLI', 'user', $2)`,
    [user.rows[0].id, String(user.rows[0].id)],
  );

  console.log("Admin password reset successfully.");
} catch (error) {
  rl.close();
  console.error(error instanceof Error ? error.message : "Admin reset failed.");
  process.exit(1);
} finally {
  await db.end();
}
