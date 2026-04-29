import { Router } from "express";
import { authenticateToken, isAdmin } from "../middleware/authMiddleware";
import { 
  getAlerts, 
  acknowledgeAlert, 
  acknowledgeAllAlerts, 
  purgeAlerts, 
  triggerIDSAlert,
  exportAlerts // <--- ADD THIS RIGHT HERE
} from "../controllers/alertController";

const router = Router();

// Standard operator routes
router.get("/", authenticateToken, getAlerts);
router.post("/:id/acknowledge", authenticateToken, acknowledgeAlert);
router.post("/acknowledge-all", authenticateToken, acknowledgeAllAlerts);
router.get("/export", authenticateToken, exportAlerts);
// Admin / System routes
router.delete("/", authenticateToken, isAdmin, purgeAlerts);
  
// The new IDS Trigger route
router.post("/trigger", authenticateToken, triggerIDSAlert);

// THIS IS THE CRITICAL LINE! It must export "router", not a function.
export default router;