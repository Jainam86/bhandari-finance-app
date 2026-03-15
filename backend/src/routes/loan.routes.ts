import { Router } from "express";
import { LoanService } from "../services/loan.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

const router = Router();

// GET /api/v1/loans — list loans
router.get("/", authenticate, authorize(["ADMIN", "ACCOUNTANT", "BACKEND", "ROUTE_MANAGER"]), async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
    const filters = {
      status: req.query.status,
      customer_id: req.query.customer_id
    };
    const result = await LoanService.listLoans(filters, page, limit);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

// POST /api/v1/loans — create loan
router.post("/", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), async (req, res, next) => {
  try {
    const creatorId = req.user?.id as string;
    const loan = await LoanService.createLoan(req.body, creatorId);
    res.status(201).json({ success: true, data: loan });
  } catch (err) { next(err); }
});

// GET /api/v1/loans/:id — loan detail
router.get("/:id", authenticate, authorize(["ADMIN", "ACCOUNTANT", "ROUTE_MANAGER"]), async (req, res, next) => {
  try {
    const loanId = req.params.id as string;
    const loan = await LoanService.getLoanById(loanId);
    res.json({ success: true, data: loan });
  } catch (err) { next(err); }
});

// PUT /api/v1/loans/:id — edit loan
router.put("/:id", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), async (req, res, next) => {
  try {
    const loanId = req.params.id as string;
    const loan = await LoanService.updateLoan(loanId, req.body);
    res.json({ success: true, data: loan });
  } catch (err) { next(err); }
});

// POST /api/v1/loans/:id/approve
router.post("/:id/approve", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    const approverId = req.user?.id as string;
    const loanId = req.params.id as string;
    const loan = await LoanService.approveLoan(loanId, approverId);
    res.json({ success: true, data: loan });
  } catch (err) { next(err); }
});

// POST /api/v1/loans/:id/close
router.post("/:id/close", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    const loanId = req.params.id as string;
    const loan = await LoanService.closeLoan(loanId);
    res.json({ success: true, data: loan });
  } catch (err) { next(err); }
});

export default router;
