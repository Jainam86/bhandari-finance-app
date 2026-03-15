import { Router, Request, Response, NextFunction } from "express";
import { NotificationService } from "../services/notification.service";
import { authenticate } from "../middleware/authenticate";

const router = Router();

router.get("/", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.id as string;
    const filters = {
      unread_only: req.query.unread_only === "true",
      page: parseInt(req.query.page as string || "1"),
      limit: parseInt(req.query.limit as string || "50")
    };
    const result = await NotificationService.getNotifications(employeeId, filters);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.put("/:id/read", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employeeId = req.user?.id as string;
    const result = await NotificationService.markAsRead(req.params.id as string, employeeId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
