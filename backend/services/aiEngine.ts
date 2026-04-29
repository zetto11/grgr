import { Server } from "socket.io";
import { db } from "../config/db";
import { Jimp } from "jimp";
// --- HEURISTIC ALGORITHMS ---

// 1. Visual Tamper Analysis (Blackout Detection)
async function analyzeVisualTamper(streamUrl: string): Promise<boolean> {
  try {
    const snapshotUrl = /\/video$/i.test(streamUrl) ? streamUrl.replace(/\/video$/i, "/shot.jpg") : streamUrl;
    
    // Read the image frame into memory using Jimp
    const image = await Jimp.read(snapshotUrl);
    let darkPixels = 0;
    const totalPixels = image.bitmap.width * image.bitmap.height;

    // Scan every single pixel for luminance
    image.scan(0, 0, image.bitmap.width, image.bitmap.height, function (x, y, idx) {
      const red = this.bitmap.data[idx + 0];
      const green = this.bitmap.data[idx + 1];
      const blue = this.bitmap.data[idx + 2];
      
      // Standard Relative Luminance Formula
      const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      if (luminance < 15) darkPixels++; // Deep shadow/black threshold
    });

    // If more than 95% of the frame is completely dark, the lens is covered or destroyed
    return (darkPixels / totalPixels) > 0.95;
  } catch (err) {
    // If the simulated IP can't be reached, fail gracefully
    return false;
  }
}

// --- MAIN AI DAEMON ---

export function startAIEngine(io: Server) {
  console.log(`\n[AI ENGINE] Visual & Heuristic Defense Subsystem Initialized.`);

  // Run the threat hunter every 8 seconds
  setInterval(async () => {
    try {
      const [cameras]: any = await db.execute(
        `SELECT c.id, c.name, c.ip_simulated, c.status, c.is_blocked,
                ct.thermal_celsius, ct.load_percent, ct.signal_percent
         FROM cameras c
         LEFT JOIN camera_telemetry ct ON ct.camera_id = c.id
         WHERE c.is_blocked = 0 AND c.status = 'online'`
      );

      for (const cam of cameras) {
        let isThreat = false;
        let severity = "low";
        let type = "system";
        let description = "";

        // THREAT VECTOR 1: Hardware/DDoS Overload (Cryptojacking or Botnet)
        if (cam.load_percent > 95 && cam.thermal_celsius > 85) {
          isThreat = true;
          severity = "critical";
          type = "anomaly";
          description = `CRITICAL: Thermal runaway & resource exhaustion. Probable DDoS or rogue payload execution on node. CPU Load: ${cam.load_percent}%, Temp: ${cam.thermal_celsius}°C`;
        } 
        // THREAT VECTOR 2: RF Jamming / Suppression
        else if (cam.signal_percent < 12) {
          isThreat = true;
          severity = "high";
          type = "IDS";
          description = `IDS WARNING: Severe packet loss. Possible physical tampering or RF jamming attack targeting node connection.`;
        }
        // THREAT VECTOR 3: Visual Sabotage (Lens covered)
        // We only run this deep visual scan if the camera seems fine physically
        else {
          const isCovered = await analyzeVisualTamper(cam.ip_simulated);
          if (isCovered) {
            isThreat = true;
            severity = "critical";
            type = "anomaly";
            description = `SABOTAGE DETECTED: Zero-lux event. Camera lens has been deliberately covered, spray-painted, or physically destroyed.`;
          }
        }

        // --- ENFORCEMENT & REPORTING ---
        if (isThreat) {
          console.log(`[AI ENGINE] Threat isolated on ${cam.name} - Securing network...`);

          // 1. ISOLATE: Block the camera to prevent lateral network movement
          await db.execute("UPDATE cameras SET is_blocked = 1, status = 'offline' WHERE id = ?", [cam.id]);
          io.emit("camera_update", { id: cam.id, status: "offline", is_blocked: true });

          // 2. REPORT: Write real alert to the database
          const [result]: any = await db.execute(
            "INSERT INTO alerts (type, severity, description, camera_id) VALUES (?, ?, ?, ?)",
            [type, severity, description, cam.id]
          );

          // 3. BROADCAST: Send live to the Anomaly Detection UI
          io.emit("new_alert", {
            id: result.insertId,
            type,
            severity,
            description,
            timestamp: new Date().toISOString(),
            is_acknowledged: false,
            affected_entity: `CAM_${cam.id}`
          });

          // 4. AUDIT: Write to system logs
          await db.execute(
            "INSERT INTO system_logs (event_type, message) VALUES ('AI_AUTOMATED_DEFENSE', ?)",
            [`Node ${cam.name} isolated via AI Engine due to detected breach.`]
          );
        }
      }
    } catch (err) {
      console.error("[AI ENGINE] Processing loop error:", err);
    }
  }, 8000); // Scans the network every 8 seconds
}