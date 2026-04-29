import express from "express";
import { createServer } from "http";
import { Server } from "../frontend/node_modules/socket.io/dist/index.js";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";

// Intelligence & Hardware Services
import { startSuricataIntegration } from "./services/suricataSensor";
import { startAIEngine } from "./services/aiEngine";
import { startL2Sensor } from "./services/l2Sensor";
import { startRealTelemetry } from "./services/hardwareSensor";

// Database & Middleware
import { connectToDatabase, db } from "./config/db";
import { authenticateToken, isAdmin } from "./middleware/authMiddleware";

// Routes
import authRoutes from "./routes/authRoutes";
import createCameraRouter from "./routes/cameraRoutes";
import alertRoutes from "./routes/alertRoutes";
import logRoutes from "./routes/logRoutes";
import systemRoutes from "./routes/systemRoutes";
import { getSystemStatus, getAccessPoints, getUsers } from "./controllers/systemController";

dotenv.config();

async function startServer() {
  const isDbConnected = await connectToDatabase().catch((err) => {
    console.error("Database connection failed during startup:", err.message);
    return false;
  });

  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" }
  });

  // MAGIC LINE: This makes Socket.io globally accessible to all your controllers
  app.set("io", io);

  app.use(cors());
  app.use(express.json());
  app.use("/cam_screens", express.static(path.resolve(process.cwd(), "cam_screens")));

  app.use((req, _res, next) => {
    console.log(`[API] ${req.method} ${req.url}`);
    next();
  });

  // Basic Health Check
  app.get("/api/health", (_req, res) => res.json({
    status: "alive",
    dbConnected: isDbConnected
  }));

  // Mount API Routes
  app.use("/api/auth", authRoutes);
  app.use("/api/cameras", createCameraRouter(io));
  app.use("/api/alerts", alertRoutes);
  app.use("/api/logs", logRoutes);
  app.use("/api/system", systemRoutes);

  // System Endpoints
  app.get("/api/system-status", authenticateToken, getSystemStatus);
  app.get("/api/access-points", authenticateToken, getAccessPoints);
  app.get("/api/users", authenticateToken, isAdmin, getUsers);

  // --- START INTELLIGENCE & SENSOR SERVICES ---
  
  if (isDbConnected) {
    // 1. Start the AI Threat Hunter
    startAIEngine(io);
    
    // 2. Start the L2 Network Sensor
    startL2Sensor(io);

    // 3. Start reading REAL physical hardware metrics
    startRealTelemetry(io);

    // 4. Start Suricata NIDS Integration
    startSuricataIntegration(io);
  } else {
    console.warn("Skipping Intelligence Services: Database is offline.");
  }

  // --- BOOT SERVER ---
  const PORT = Number(process.env.PORT || 3000);
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`\n--- SOC BACKEND API ONLINE ---`);
    console.log(`Port: ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`Database: ${isDbConnected ? "CONNECTED" : "DISCONNECTED"}`);
    console.log(`-------------------------------\n`);
  });
}

startServer();