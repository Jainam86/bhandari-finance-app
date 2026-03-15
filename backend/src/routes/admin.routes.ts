import { Router, Request, Response, NextFunction } from "express";
import { AdminService } from "../services/admin.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

const router = Router();

router.get("/dashboard", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await AdminService.getAdminDashboard();
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/approvals", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await AdminService.getApprovalsQueue();
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/approvals/customer/:id", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = req.user?.id as string;
    const io = req.app.get("io");
    const result = await AdminService.approveCustomer(req.params.id as string, adminId, io);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/approvals/loan/:id", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = req.user?.id as string;
    const io = req.app.get("io");
    const result = await AdminService.approveLoan(req.params.id as string, adminId, io);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/customers/:id/blacklist", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminId = req.user?.id as string;
    const result = await AdminService.blacklistCustomer(req.params.id as string, adminId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
