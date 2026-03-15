import { Router, Request, Response, NextFunction } from "express";
import { CustomerService } from "../services/customer.service";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { customerCreateSchema, customerUpdateSchema, customerStatusSchema } from "../../../shared/zod-schemas";

const router = Router();

// GET /api/v1/customers — paginated list, default 50 records, max 100.
// Accessible by ADMIN, ACCOUNTANT, BACKEND, ROUTE_MANAGER, CASHIER.
router.get("/", authenticate, authorize(["ADMIN", "ACCOUNTANT", "BACKEND", "ROUTE_MANAGER", "COLLECTION_GUY", "PENDING_GUY"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    let limit = parseInt(req.query.limit as string) || 50;
    if (limit > 100) limit = 100;

    const filters = {
      status: req.query.status,
      search: req.query.search,
      route_id: req.query.route_id,
    };

    const result = await CustomerService.listCustomers(filters, page, limit);
    res.json({ success: true, data: result });
  } catch(err) { next(err); }
});

// POST /api/v1/customers — create customer.
// Accessible by ADMIN, ACCOUNTANT, BACKEND, MARKETING.
router.post("/", authenticate, authorize(["ADMIN", "ACCOUNTANT", "BACKEND", "MARKETING"]), validate(customerCreateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const creatorId = req.user?.id as string;
    const customer = await CustomerService.createCustomer(req.body, creatorId);
    res.status(201).json({ success: true, data: customer });
  } catch(err) { next(err); }
});

// GET /api/v1/customers/:id — customer detail.
// Same roles as list.
router.get("/:id", authenticate, authorize(["ADMIN", "ACCOUNTANT", "BACKEND", "ROUTE_MANAGER", "COLLECTION_GUY", "PENDING_GUY"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customerId = req.params.id as string;
    const customer = await CustomerService.getCustomerById(customerId);
    res.json({ success: true, data: customer });
  } catch(err) { next(err); }
});

// PUT /api/v1/customers/:id — update customer.
// ADMIN only.
router.put("/:id", authenticate, authorize(["ADMIN"]), validate(customerUpdateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customerId = req.params.id as string;
    const customer = await CustomerService.updateCustomer(customerId, req.body);
    res.json({ success: true, data: customer });
  } catch(err) { next(err); }
});

// PUT /api/v1/customers/:id/status — change status.
// ADMIN, ACCOUNTANT only.
router.put("/:id/status", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), validate(customerStatusSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actorId = req.user?.id as string;
    const customerId = req.params.id as string;
    const customer = await CustomerService.changeStatus(customerId, req.body.status, actorId);
    res.json({ success: true, data: customer });
  } catch(err) { next(err); }
});

// POST /api/v1/customers/:id/approve — owner approval.
// ADMIN only.
router.post("/:id/approve", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const approverId = req.user?.id as string;
    const customerId = req.params.id as string;
    const customer = await CustomerService.approveCustomer(customerId, approverId);
    res.json({ success: true, data: customer });
  } catch(err) { next(err); }
});

export default router;
