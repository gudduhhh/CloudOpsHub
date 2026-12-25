import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { db } from "./db";

export type AuthRequest = Request & {
  user?: {
    id: string;
    email: string;
    role: string;
  };
};

export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ")
    ? header.slice("Bearer ".length)
    : null;

  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return res.status(500).json({ error: "JWT_SECRET is missing" });
  }

  try {
    const payload = jwt.verify(token, secret);

    if (typeof payload !== "object" || !payload.sub) {
      return res.status(401).json({ error: "Invalid token" });
    }

    req.user = {
      id: String(payload.sub),
      email: String(payload.email),
      role: String(payload.role),
    };

    const issuedAt = typeof (payload as any).iat === "number"
      ? Number((payload as any).iat)
      : 0;

    db.query(
      "SELECT password_changed_at FROM users WHERE id = $1",
      [req.user.id],
    )
      .then((result: { rows: Array<{ password_changed_at: string | null }> }) => {
        const changedAt = result.rows[0]?.password_changed_at;

        if (
          changedAt &&
          issuedAt &&
          new Date(changedAt).getTime() / 1000 > issuedAt
        ) {
          return res.status(401).json({
            error: "Session expired. Please sign in again.",
          });
        }

        next();
      })
      .catch(() => {
        return res.status(500).json({
          error: "Could not validate session",
        });
      });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRoles(...allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: "You do not have permission to perform this action",
      });
    }

    next();
  };
}
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}