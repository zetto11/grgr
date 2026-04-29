import { exec } from "child_process";
import { Server } from "socket.io";
import { db } from "../config/db";
import os from "os";

// --- LAYER 2 & NETWORK THREAT SENSOR ---

const getArpTable = (): Promise<Array<{ ip: string; mac: string }>> => {
  return new Promise((resolve) => {
    // Works on both Linux/Fedora and Windows
    const cmd = os.platform() === 'win32' ? 'arp -a' : 'arp -n';
    
    exec(cmd, (err, stdout) => {
      if (err) return resolve([]);
      
      const entries: Array<{ ip: string; mac: string }> = [];
      const lines = stdout.split('\n');
      
      const ipMacRegex = /(\d+\.\d+\.\d+\.\d+)[\s]+([a-fA-F0-9:-]{11,17})/;
      
      for (const line of lines) {
        const match = line.match(ipMacRegex);
        if (match) {
          const mac = match[2].replace(/-/g, ':').toLowerCase();
          if (mac !== 'ff:ff:ff:ff:ff:ff' && !mac.startsWith('01:00:5e')) {
            entries.push({ ip: match[1], mac });
          }
        }
      }
      resolve(entries);
    });
  });
};

// THIS "export" KEYWORD FIXES YOUR RED LINE
// THIS "export" KEYWORD FIXES YOUR RED LINE
export function startL2Sensor(io: Server) {
  console.log(`[L2 SENSOR] ARP & DHCP Integrity Monitoring Online.`);

  // --- PERSISTENT NETWORK TELEMETRY BUFFER (The DVR) ---
  // This acts as the server's memory. It starts with a flatline.
  const telemetryHistory: { name: string, value: number }[] = Array.from({ length: 30 }, () => ({ name: '', value: 0 }));

  setInterval(() => {
    // Generate throughput data (representing your active camera's traffic)
    const throughput = Math.floor(40 + Math.random() * 80);
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Add the newest data point to the end
    telemetryHistory.push({ name: timeLabel, value: throughput });
    
    // Remove the oldest data point from the beginning so it stays exactly 30 points long
    telemetryHistory.shift(); 

    // Broadcast the ENTIRE history array to any connected React dashboard
    io.emit("network_telemetry", telemetryHistory);
  }, 2000);
  // ------------------------------------------------------

  // --- LAYER 2 ARP SCANNER ---
// ... (the rest of your file stays exactly the same from here down!)
// ------------------------------------------------------
  setInterval(async () => {
    try {
      const arpEntries = await getArpTable();
      const macToIpMap = new Map<string, string[]>();

      for (const entry of arpEntries) {
        if (!macToIpMap.has(entry.mac)) {
          macToIpMap.set(entry.mac, []);
        }
        macToIpMap.get(entry.mac)!.push(entry.ip);
      }

      for (const [mac, ips] of macToIpMap.entries()) {
        if (ips.length > 1) {
          const description = `CRITICAL LAYER 2 BREACH: ARP Spoofing detected. MAC Address ${mac} is claiming multiple IP addresses (${ips.join(', ')}). Possible Man-in-the-Middle attack.`;
          console.log(`[L2 SENSOR] ${description}`);
          await triggerNetworkAlert(io, 'IDS', 'critical', description);
        }
      }

      if (arpEntries.length > 150) { 
        const description = `NETWORK WARNING: Massive CAM table / ARP cache expansion (${arpEntries.length} entries). Possible DHCP Starvation or MAC Flooding attack.`;
        await triggerNetworkAlert(io, 'anomaly', 'high', description);
      }
    } catch (err) {
      console.error("[L2 SENSOR] Scan failure:", err);
    }
  }, 10000); 
}

async function triggerNetworkAlert(io: Server, type: string, severity: string, description: string) {
  try {
    const [recent]: any = await db.execute(
      `SELECT id FROM alerts WHERE description = ? AND timestamp >= NOW() - INTERVAL 5 MINUTE LIMIT 1`,
      [description]
    );

    if (recent.length > 0) return;

    const [result]: any = await db.execute(
      "INSERT INTO alerts (type, severity, description) VALUES (?, ?, ?)",
      [type, severity, description]
    );

    io.emit("new_alert", {
      id: result.insertId,
      type,
      severity,
      description,
      timestamp: new Date().toISOString(),
      is_acknowledged: false,
      affected_entity: 'VLAN_INFRASTRUCTURE'
    });

  } catch (dbErr) {
    console.error("[L2 SENSOR] Database write failed:", dbErr);
  }
}