import { Router, Request, Response, NextFunction } from "express";
import { MarketingService } from "../services/marketing.service";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { z } from "zod";

const router = Router();

// Zod schemas

export const createLeadSchema = z.object({
  full_name: z.string().min(1),
  phone_numbers: z.array(z.string()).min(1),
  shop_name: z.string().min(1),
  shop_address: z.string().min(1),
  business_type: z.string().min(1),
  loan_amount_interested: z.union([z.string(), z.number()]).optional(),
  notes: z.string().optional()
});

export const updateLeadSchema = z.object({
  full_name: z.string().min(1).optional(),
  phone_numbers: z.array(z.string()).min(1).optional(),
  shop_name: z.string().min(1).optional(),
  shop_address: z.string().min(1).optional(),
  business_type: z.string().min(1).optional(),
  loan_amount_interested: z.union([z.string(), z.number()]).optional(),
  notes: z.string().optional(),
  status: z.enum(["normal", "rejected"]).optional()
});

export const convertLeadSchema = z.object({
  full_name: z.string().min(1),
  phone_numbers: z.array(z.string()).min(1),
  shop_name: z.string().optional(),
  shop_address: z.string().optional(),
  business_type: z.string().min(1),
  occupation: z.string().min(1),
  religion: z.string().min(1),
  area: z.string().min(1),
  zone: z.string().min(1),
  route_id: z.string().uuid(),
  house_address: z.string().min(1),
  document_collector_id: z.string().uuid(),
  form_filled_by_id: z.string().uuid(),
  notes: z.string().optional()
});

// Routes

router.get("/leads", authenticate, authorize(["MARKETING", "ROUTE_MANAGER", "ACCOUNTANT", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = parseInt(req.query.limit as string) || 50;
    const filters = {
      status: req.query.status as string,
      page,
      limit
    };
    const requestedBy = req.user?.id as string;
    const requestedRole = req.user?.role as string;

    const result = await MarketingService.listLeads(filters, requestedBy, requestedRole);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/leads", authenticate, authorize(["MARKETING", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = createLeadSchema.parse(req.body);
    const addedBy = req.user?.id as string;
    const result = await MarketingService.createLead(validated, addedBy);
    res.status(201).json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/leads/:id", authenticate, authorize(["MARKETING", "ROUTE_MANAGER", "ACCOUNTANT", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MarketingService.getLead(req.params.id as string);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.put("/leads/:id", authenticate, authorize(["MARKETING", "ROUTE_MANAGER", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = updateLeadSchema.parse(req.body);
    const requestedBy = req.user?.id as string;
    const requestedRole = req.user?.role as string;
    const result = await MarketingService.updateLead(req.params.id as string, validated, requestedBy, requestedRole);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post("/leads/:id/convert", authenticate, authorize(["MARKETING", "ACCOUNTANT", "ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validated = convertLeadSchema.parse(req.body);
    const requestedBy = req.user?.id as string;
    const result = await MarketingService.convertLeadToCustomer(req.params.id as string, validated, requestedBy);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.get("/reports/commission", authenticate, authorize(["ADMIN"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filters = {
      marketing_employee_id: req.query.marketing_employee_id as string,
      from_date: req.query.from_date as string,
      to_date: req.query.to_date as string
    };
    const result = await MarketingService.getCommissionReport(filters);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

export default router;
