import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Router } from "express";
import { z } from "zod";
import { db } from "./db";
import { requireAuth, requireRoles, type AuthRequest } from "./auth-middleware";

const router = Router();

const authSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(120).optional(),
});

function createToken(user: { id: string; email: string; role: string }) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    secret,
    { expiresIn: "1d" },
  );
}

router.post("/register", async (req, res) => {
  const parsed = authSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid input",
      details: parsed.error.flatten(),
    });
  }

  const { email, password, name } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  try {
    const existing = await db.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail],
    );

    if (existing.rowCount) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'field_employee')
       RETURNING id, name, email, role`,
      [name ?? normalizedEmail.split("@")[0], normalizedEmail, passwordHash],
    );

    const user = result.rows[0];
    const token = createToken(user);

    return res.status(201).json({ user, token });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({ error: "Could not create account" });
  }
});

router.post("/login", async (req, res) => {
  const parsed = authSchema.pick({ email: true, password: true }).safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Valid email and password are required" });
  }

  const { email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  try {
    const result = await db.query(
      `SELECT id, name, email, password_hash, role, is_active
       FROM users
       WHERE email = $1`,
      [normalizedEmail],
    );

    const user = result.rows[0];

    if (!user || !user.is_active) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const token = createToken(safeUser);

    return res.json({
      user: safeUser,
      token,
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Could not sign in" });
  }
});



router.patch("/password", requireAuth, async (req: AuthRequest, res) => {
  const { currentPassword, newPassword } = req.body;

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    newPassword.length < 8
  ) {
    return res.status(400).json({
      error: "New password must be at least 8 characters",
    });
  }

  try {
    const result = await db.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [req.user?.id],
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await db.query(
      "UPDATE users SET password_hash = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2",
      [passwordHash, req.user?.id],
    );

    await db.query(
      `INSERT INTO audit_log (actor_id, action, entity, entity_id)
       VALUES ($1, 'Password changed', 'user', $2)`,
      [req.user?.id, req.user?.id],
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("Password change error:", error);
    return res.status(500).json({ error: "Could not change password" });
  }
});

router.post("/forgot-password", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();

  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  const userResult = await db.query(
    "SELECT id, email FROM users WHERE email = $1 AND is_active = true",
    [email],
  );

  if (!userResult.rows[0]) {
    return res.json({ success: true });
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const otpHash = await bcrypt.hash(otp, 12);

  await db.query(
    `UPDATE password_reset_requests
     SET used_at = NOW()
     WHERE user_id = $1 AND used_at IS NULL`,
    [userResult.rows[0].id],
  );

  await db.query(
    `INSERT INTO password_reset_requests
      (user_id, email, otp_hash, otp_code, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')`,
    [userResult.rows[0].id, email, otpHash, otp],
  );

  return res.json({
    success: true,
    message: "Reset request sent to the administrator.",
  });
});

router.get(
  "/password-reset-requests",
  requireAuth,
  requireRoles("operations_admin"),
  async (_req, res) => {
    const result = await db.query(
      `SELECT id, email, otp_code, expires_at, created_at
       FROM password_reset_requests
       WHERE used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC`,
    );

    return res.json({ requests: result.rows });
  },
);

router.post("/reset-password", async (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const otp = String(req.body?.otp ?? "").trim();
  const newPassword = String(req.body?.newPassword ?? "");

  if (!email || !otp || newPassword.length < 8) {
    return res.status(400).json({
      error: "Email, OTP and a password of at least 8 characters are required",
    });
  }

  const result = await db.query(
    `SELECT *
     FROM password_reset_requests
     WHERE email = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [email],
  );

  const request = result.rows[0];

  if (!request || !(await bcrypt.compare(otp, request.otp_hash))) {
    return res.status(400).json({ error: "Invalid or expired OTP" });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await db.query(
    `UPDATE users
     SET password_hash = $1,
         password_changed_at = NOW(),
         updated_at = NOW()
     WHERE id = $2`,
    [passwordHash, request.user_id],
  );

  await db.query(
    "UPDATE password_reset_requests SET used_at = NOW() WHERE id = $1",
    [request.id],
  );

  await db.query(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id)
     VALUES ($1, 'Password reset completed', 'user', $2)`,
    [request.user_id, request.user_id],
  );

  return res.json({ success: true });
});
router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.is_active,
              p.phone, p.avatar_url, p.hub_id
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [req.user?.id],
    );

    const user = result.rows[0];

    if (!user || !user.is_active) {
      return res.status(401).json({ error: "User not found or inactive" });
    }

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone ?? "",
        avatarUrl: user.avatar_url ?? null,
        hubId: user.hub_id ?? null,
      },
    });
  } catch (error) {
    console.error("Me endpoint error:", error);
    return res.status(500).json({ error: "Could not load user" });
  }
});
export default router;
