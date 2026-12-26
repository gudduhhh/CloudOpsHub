import "./bootstrap";
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { checkDatabase } from "./src/db";
import authRouter from "./src/auth";
import operationsRouter from "./src/operations";
import settingsRouter from "./src/settings";
import { collectDefaultMetrics, register } from "prom-client";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./src/openapi";

const app = express();
const PORT = Number(process.env.API_PORT || 4000);
collectDefaultMetrics();

app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173", "http://localhost:8080"],
    credentials: true,
  }),
);

app.use(express.json());
app.use(helmet());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again later." },
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use("/api/auth", authRouter);
app.use("/api", operationsRouter);
app.use("/api", settingsRouter);

app.get("/api/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.get("/api/health", async (_req, res) => {
  try {
    const database = await checkDatabase();

    res.json({
      service: "cloudopshub-api",
      status: "healthy",
      database: "connected",
      databaseTime: database.current_time,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      service: "cloudopshub-api",
      status: "unhealthy",
      database: "disconnected",
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.listen(PORT, () => {
  console.log(`CLOUDOPSHUB API running at http://localhost:${PORT}`);
});
