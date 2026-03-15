import { Router, Request, Response, NextFunction } from "express";
import { ManagerService } from "../services/manager.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { z } from "zod";

const router = Router();

// Zod schemas

export const assignSessionSchema = z.object({
  route_id: z.string().uuid(),
  session_type: z.enum(["COLLECTION", "PENDING"]),
  session_time: z.enum(["MORNING", "EVENING"]),
  assigned_employee_id: z.string().uuid(),
  session_date: z.string()
});

export const applyPenaltySchema = z.object({
  loan_account_id: z.string().uuid(),
  amount: z.union([z.string(), z.number()]),
  session_id: z.string().uuid().optional()
});

export const temporaryTransferSchema = z.object({
  loan_account_id: z.string().uuid(),
  to_route_id: z.string().uuid(),
  transfer_date: z.string()
});

// Routes

router.get("/dashboard", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const managerId = req.user?.id as string;
    const result = await ManagerService.getManagerDashboard(managerId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/sessions/assign", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = assignSessionSchema.parse(req.body);
    const managerId = req.user?.id as string;
    const io = req.app.get("io");
    const result = await ManagerService.assignSession(validated, managerId, io);
    res.status(201).json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/penalty", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = applyPenaltySchema.parse(req.body);
    const managerId = req.user?.id as string;
    const io = req.app.get("io");
    const result = await ManagerService.applyPenalty(validated, managerId, io);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/transfer/temporary", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = temporaryTransferSchema.parse(req.body);
    const managerId = req.user?.id as string;
    const result = await ManagerService.temporaryRouteTransfer(validated, managerId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/routes/:routeId/progress", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const managerId = req.user?.id as string;
    const routeId = req.params.routeId as string;
    const result = await ManagerService.getRouteProgress(routeId, managerId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
