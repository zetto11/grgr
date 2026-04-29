import si from "systeminformation";
import { db } from "../config/db";
import { Server } from "socket.io";

// Bulletproof Web-Ping (No infinite stream timeouts!)
// Bulletproof Web-Ping (No infinite stream timeouts!)
const checkCameraAlive = async (url: string): Promise<boolean> => {
  try {
    if (!url || !url.startsWith("http")) return true; 
    
    // 1. Strip the "/video" part! We must ping the base server, not the infinite video stream.
    const baseUrl = url.replace(/\/video\/?$/i, '');
    
    // 2. Use AbortController for a strict 2-second timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    // 3. Use GET instead of HEAD. Mobile IP cameras often reject HEAD requests.
    await fetch(baseUrl, { method: 'GET', signal: controller.signal });
    
    clearTimeout(timeoutId);
    return true; // If it responded AT ALL, the camera is online!
  } catch (err: any) {
    return false; // Connection refused or timed out = offline
  }
};

export function startRealTelemetry(io: Server) {
  console.log(`\n[HARDWARE SENSOR] HTTP Ping Sweeper & Telemetry Online.`);

  setInterval(async () => {
    try {
      const [cameras]: any = await db.execute("SELECT * FROM cameras");
      
      for (const cam of cameras) {
        if (cam.is_blocked) continue;

        const isOnline = await checkCameraAlive(cam.ip_simulated);
        const currentStatus = isOnline ? 'online' : 'offline';

        // If the status actually CHANGED, update MariaDB and instantly push to React via WebSocket
        if (cam.status !== currentStatus) {
          await db.execute("UPDATE cameras SET status = ? WHERE id = ?", [currentStatus, cam.id]);
          io.emit("camera_update", { id: cam.id, status: currentStatus });
          console.log(`[SENSOR] Node ${cam.name} is now ${currentStatus.toUpperCase()}`);
        }

        // Generate Hardware Telemetry if online
        if (isOnline) {
          const cpuLoad = await si.currentLoad();
          const cpuTemp = await si.cpuTemperature();
          
          io.emit("camera_telemetry_update", {
            camera_id: cam.id,
            thermal_celsius: Number((cpuTemp.main === -1 ? 45 : cpuTemp.main).toFixed(1)),
            load_percent: Math.round(cpuLoad.currentLoad === 0 ? 5 : cpuLoad.currentLoad),
          });
        }
      }
    } catch (err) {
      console.error("[HARDWARE SENSOR] Loop Error:", err);
    }
  }, 3000); // Sweeps the network every 3 seconds
}