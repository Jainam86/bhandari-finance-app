import { Router } from "express";
import { PendingService } from "../services/pending.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { z } from "zod";

const router = Router();

// Zod Schemas
const buildPendingListSchema = z.object({
  items: z.array(z.object({ loan_account_id: z.string().uuid() })).min(1)
});

const transferToCollectionSchema = z.object({
  target_session_id: z.string().uuid()
});

/**
 * Routes
 */

// GET /api/v1/pending/sessions/:sessionId/list
router.get("/sessions/:sessionId/list", authenticate, authorize(["ROUTE_MANAGER", "PENDING_GUY", "ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const list = await PendingService.getPendingList(req.params.sessionId as string);
    res.json({ success: true, data: list });
  } catch (err) { next(err); }
});

// GET /api/v1/pending/sessions/:sessionId/suggested
router.get("/sessions/:sessionId/suggested", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req, res, next) => {
  try {
    // We need route_id for this. Usually it's linked to the session.
    // Let's find the session first to get route_id.
    const { prisma } = await import("../lib/prisma"); 
    const session = await prisma.collectionSession.findUnique({ where: { id: req.params.sessionId as string } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };

    const suggestions = await PendingService.getSuggestedDefaulters(session.route_id);
    res.json({ success: true, data: suggestions });
  } catch (err) { next(err); }
});

// POST /api/v1/pending/sessions/:sessionId/list
router.post("/sessions/:sessionId/list", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req, res, next) => {
  try {
    const validated = buildPendingListSchema.parse(req.body);
    const managerId = req.user?.id as string;
    const list = await PendingService.buildPendingList(req.params.sessionId as string, validated.items, managerId);
    res.json({ success: true, data: list });
  } catch (err) { next(err); }
});

// DELETE /api/v1/pending/list/:id
router.delete("/list/:id", authenticate, authorize(["ROUTE_MANAGER", "ADMIN"]), async (req, res, next) => {
  try {
    const managerId = req.user?.id as string;
    const result = await PendingService.removeFromPendingList(req.params.id as string, managerId);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

// POST /api/v1/pending/list/:id/transfer-to-collection
router.post("/list/:id/transfer-to-collection", authenticate, authorize(["PENDING_GUY", "ROUTE_MANAGER", "ADMIN"]), async (req, res, next) => {
  try {
    const validated = transferToCollectionSchema.parse(req.body);
    const requestedBy = req.user?.id as string;
    const io = req.app.get("io");
    const result = await PendingService.transferToCollection(req.params.id as string, validated.target_session_id, requestedBy, io);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
