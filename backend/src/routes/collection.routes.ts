import { Router } from "express";
import { CollectionService } from "../services/collection.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { SessionStatus, SessionType, SessionTime } from "@prisma/client";

const router = Router();

/**
 * Sessions
 */

// Create session assignment
router.post("/sessions", authenticate, authorize(["ROUTE_MANAGER"]), async (req, res, next) => {
  try {
    const creatorId = req.user?.id as string;
    const session = await CollectionService.createSession({
      route_id: req.body.route_id,
      session_type: req.body.session_type,
      session_time: req.body.session_time,
      assigned_employee_id: req.body.assigned_employee_id,
      assigned_by: creatorId,
    });
    res.status(201).json({ success: true, data: session });
  } catch (err) { next(err); }
});

// Start session
router.put("/sessions/:id/start", authenticate, authorize(["COLLECTION_GUY", "PENDING_GUY"]), async (req, res, next) => {
  try {
    const employeeId = req.user?.id as string;
    const session = await CollectionService.startSession(req.params.id as string, employeeId);
    res.json({ success: true, data: session });
  } catch (err) { next(err); }
});

// End session
router.put("/sessions/:id/end", authenticate, authorize(["COLLECTION_GUY", "PENDING_GUY"]), async (req, res, next) => {
  try {
    const employeeId = req.user?.id as string;
    const session = await CollectionService.endSession(req.params.id as string, employeeId);
    res.json({ success: true, data: session });
  } catch (err) { next(err); }
});

// Force end session
router.put("/sessions/:id/force-end", authenticate, authorize(["ROUTE_MANAGER", "ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const managerId = req.user?.id as string;
    const session = await CollectionService.forceEndSession(req.params.id as string, managerId);
    res.json({ success: true, data: session });
  } catch (err) { next(err); }
});

// List sessions
router.get("/sessions", authenticate, authorize(["ROUTE_MANAGER", "CASHIER", "ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const filters = {
      route_id: req.query.route_id as string,
      session_date: req.query.session_date as string,
      status: req.query.status as SessionStatus,
    };
    const sessions = await CollectionService.listSessions(filters);
    res.json({ success: true, data: sessions });
  } catch (err) { next(err); }
});

/**
 * Entries
 */

// Submit one entry
router.post("/sessions/:id/entries", authenticate, authorize(["COLLECTION_GUY", "PENDING_GUY"]), async (req, res, next) => {
  try {
    const employeeId = req.user?.id as string;
    const entry = await CollectionService.submitEntry(req.params.id as string, employeeId, req.body);
    res.status(201).json({ success: true, data: entry });
  } catch (err) { next(err); }
});

// Verify one entry
router.put("/entries/:id/verify", authenticate, authorize(["CASHIER"]), async (req, res, next) => {
  try {
    const cashierId = req.user?.id as string;
    const entry = await CollectionService.verifyEntry(req.params.id as string, cashierId);
    res.json({ success: true, data: entry });
  } catch (err) { next(err); }
});

// Post all session entries to accounting
router.post("/sessions/:id/post-all", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const postedBy = req.user?.id as string;
    const result = await CollectionService.postAllSessionEntries(req.params.id as string, postedBy);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
