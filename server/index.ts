import "dotenv/config";
import express from "express";
import cors from "cors";
import { checkDatabase } from "./src/db";
import authRouter from "./src/auth";
import operationsRouter from "./src/operations";
import settingsRouter from "./src/settings";

const app = express();
const PORT = Number(process.env.API_PORT || 4000);

app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173", "http://localhost:8080"],
    credentials: true,
  }),
);

app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api", operationsRouter);
app.use("/api", settingsRouter);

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
  } catch {
    res.status(503).json({
      service: "cloudopshub-api",
      status: "unhealthy",
      database: "disconnected",
    });
  }
});

app.listen(PORT, () => {
  console.log(`CLOUDOPSHUB API running at http://localhost:${PORT}`);
});
