import { Router, Request, Response, NextFunction } from "express";
import { GpsService } from "../services/gps.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { z } from "zod";

const router = Router();

// Zod schemas

export const pingSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number().optional()
});

// Routes

router.post("/ping", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = pingSchema.parse(req.body);
    const employeeId = req.user?.id as string;
    const result = await GpsService.pingLocation(employeeId, validated);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/live", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const requestedBy = req.user?.id as string;
    const requestedRole = req.user?.role as string;
    const result = await GpsService.getLiveLocations(requestedRole, requestedBy);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/replay/:employeeId", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.params.employeeId as string;
    const date = req.query.date as string;
    if (!date) throw { status: 400, message: "Date query parameter is required", code: "MISSING_DATE" };
    
    const requestedBy = req.user?.id as string;
    const requestedRole = req.user?.role as string;
    
    const result = await GpsService.getRouteReplay(employeeId, date, requestedRole, requestedBy);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/suspicious", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filters = {
      from_date: req.query.from_date as string,
      to_date: req.query.to_date as string,
      employee_id: req.query.employee_id as string,
      reviewed: req.query.reviewed !== undefined ? req.query.reviewed === "true" : undefined
    };
    const result = await GpsService.getSuspiciousActivity(filters);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.put("/suspicious/:id/review", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reviewedBy = req.user?.id as string;
    const result = await GpsService.markReviewed(req.params.id as string, reviewedBy);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
