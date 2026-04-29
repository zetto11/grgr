import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { db } from "../config/db";
import { Server } from "socket.io";

const acknowledgedValue = (value: unknown) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") return value === "1" || value.toLowerCase() === "true";
  return false;
};

export const getAlerts = async (_req: AuthRequest, res: Response) => {
  try {
    const [rows]: any = await db.execute(
      `SELECT id, type, severity, description, camera_id, timestamp,
              NULL as explanation,
              is_acknowledged
       FROM alerts
       ORDER BY timestamp DESC
       LIMIT 200`
    );

    const normalized = Array.isArray(rows)
      ? rows.map((row: any) => ({
          ...row,
          affected_entity: row.camera_id ? `CAM_${row.camera_id}` : "SYSTEM_CORE",
          is_acknowledged: acknowledgedValue(row.is_acknowledged),
        }))
      : [];

    res.json(normalized);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const acknowledgeAlert = async (req: AuthRequest, res: Response) => {
  try {
    const alertId = Number(req.params.id);
    if (!Number.isFinite(alertId)) {
      return res.status(400).json({ error: "Invalid alert id" });
    }

    const [result]: any = await db.execute(
      "UPDATE alerts SET is_acknowledged = 1 WHERE id = ?",
      [alertId]
    );

    if (!result?.affectedRows) {
      return res.status(404).json({ error: "Alert not found" });
    }

    res.json({ success: true, id: alertId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const acknowledgeAllAlerts = async (_req: AuthRequest, res: Response) => {
  try {
    const [result]: any = await db.execute("UPDATE alerts SET is_acknowledged = 1 WHERE is_acknowledged = 0");
    res.json({ success: true, updated: result?.affectedRows || 0 });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const purgeAlerts = async (_req: AuthRequest, res: Response) => {
  try {
    const [result]: any = await db.execute("DELETE FROM alerts");
    res.json({ success: true, deleted: result?.affectedRows || 0 });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
export const triggerIDSAlert = (io: Server) => async (req: AuthRequest, res: Response) => {
  const { type, severity, description, camera_id } = req.body;

  try {
    const [alertResult]: any = await db.execute(
      "INSERT INTO alerts (type, severity, description, camera_id) VALUES (?, ?, ?, ?)",
      [type, severity, description, camera_id || null]
    );

    // Active Mitigation: If CRITICAL/HIGH, instantly isolate the node
    if (severity === 'critical' || severity === 'high') {
      if (camera_id) {
        await db.execute("UPDATE cameras SET is_blocked = 1, status = 'offline' WHERE id = ?", [camera_id]);
        io.emit("camera_update", { id: camera_id, is_blocked: true, status: 'offline' });
        await db.execute(
          "INSERT INTO system_logs (event_type, message) VALUES ('IDS_AUTOMATED_BLOCK', ?)",
          [`Auto-blocked CAM_${camera_id} due to high-severity threat: ${description}`]
        );
      }
    }

    const [newAlert]: any = await db.execute("SELECT * FROM alerts WHERE id = ?", [alertResult.insertId]);
    io.emit("new_alert", newAlert[0]);

    res.status(201).json({ success: true, isolated: severity === 'critical' || severity === 'high' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
export const exportAlerts = async (req: any, res: any) => {
  try {
    const [alerts]: any = await db.execute("SELECT id, type, severity, description, timestamp FROM alerts ORDER BY timestamp DESC LIMIT 500");
    
    // Create CSV Headers
    let csv = "ID,Type,Severity,Description,Timestamp\n";
    
    // Loop through database rows and add to CSV
    alerts.forEach((a: any) => {
      // Escape commas in descriptions to prevent CSV breaking
      const safeDesc = a.description ? a.description.replace(/,/g, ';') : '';
      csv += `${a.id},${a.type},${a.severity},${safeDesc},${new Date(a.timestamp).toISOString()}\n`;
    });

    res.header('Content-Type', 'text/csv');
    res.attachment(`Sector_Log_${new Date().toISOString().split('T')[0]}.csv`);
    return res.send(csv);
  } catch (error) {
    console.error("[API] Failed to export alerts:", error);
    res.status(500).json({ error: "Export failed" });
  }
};