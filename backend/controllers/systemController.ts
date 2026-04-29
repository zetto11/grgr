import { Request, Response } from "express";
import { db } from "../config/db";

export const getSystemStatus = async (req: Request, res: Response) => {
  try {
    // 1. Fetch REAL cameras from the database
    const [cameras] = await db.execute("SELECT * FROM cameras");
    
    // 2. Fetch REAL alerts (newest first, limit to 50 for performance)
    const [alerts] = await db.execute("SELECT * FROM alerts ORDER BY timestamp DESC LIMIT 50");

    res.json({
      cameras: cameras || [],
      alerts: alerts || []
    });
  } catch (error) {
    console.error("[API] Error fetching live system status:", error);
    res.status(500).json({ error: "Failed to fetch real system data from MariaDB" });
  }
};

export const getAccessPoints = async (req: Request, res: Response) => {
  res.json([]); // Add DB query here later if you create an access_points table
};

export const getUsers = async (req: Request, res: Response) => {
  try {
    const [users] = await db.execute("SELECT id, username, role FROM users");
    res.json(users || []);
  } catch (error) {
    console.error("[API] Error fetching users:", error);
    res.status(500).json({ error: "Failed to fetch users" });
  }
};