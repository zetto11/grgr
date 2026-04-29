import { Tail } from "tail";
import { Server } from "socket.io";
import { db } from "../config/db";
import fs from "fs";

export function startSuricataIntegration(io: Server) {
  console.log(`\n[SURICATA BRIDGE] Initializing Deep Packet Inspection Link...`);

  const logPath = "/var/log/suricata/eve.json";

  if (!fs.existsSync(logPath)) {
    console.error(`[SURICATA BRIDGE] ERROR: Log file not found at ${logPath}. Is Suricata running?`);
    return;
  }

  const tail = new Tail(logPath, { follow: true, fromBeginning: false });

  tail.on("line", async (data) => {
    try {
      if (!data.trim()) return;
      
      const log = JSON.parse(data);

      if (log.event_type === "alert") {
        const severityMap: Record<number, string> = { 1: "critical", 2: "high", 3: "medium", 4: "low" };
        const severity = severityMap[log.alert.severity] || "low";
        
        const description = `SURICATA [SIG_${log.alert.signature_id}]: ${log.alert.signature} | Protocol: ${log.proto} | Source: ${log.src_ip}:${log.src_port || 'N/A'} -> Dest: ${log.dest_ip}:${log.dest_port || 'N/A'}`;

        console.log(`\n[SURICATA THREAT DETECTED] ${log.alert.signature}`);

        // 1. Safe Insert: Only using columns we know exist in your database!
        const [result]: any = await db.execute(
          "INSERT INTO alerts (type, severity, description) VALUES (?, ?, ?)",
          ["IDS", severity, description]
        );

        // 2. Fire the WebSockets to the Windows Dashboard!
        io.emit("new_alert", {
          id: result.insertId,
          type: "IDS",
          severity: severity,
          description: description,
          timestamp: new Date().toISOString(),
          is_acknowledged: false
        });

        // 3. Optional logging (Wrapped in a safe try/catch in case system_logs table is missing)
        try {
          await db.execute(
            "INSERT INTO system_logs (event_type, message) VALUES ('SURICATA_NIDS_EVENT', ?)",
            [`Ingested signature ${log.alert.signature_id} from NIDS engine. Source: ${log.src_ip}`]
          );
        } catch (sysLogErr) {
           // Skip safely if system_logs table doesn't exist
        }
      }
    } catch (err) {
      // 4. THE FIX: Stop hiding errors! 
      console.error("[SURICATA BRIDGE] Error saving alert:", err);
    }
  });

  tail.on("error", (error) => {
    console.error("[SURICATA BRIDGE] Tailing error:", error);
  });
}