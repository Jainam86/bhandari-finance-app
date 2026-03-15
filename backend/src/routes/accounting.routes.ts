import { Router } from "express";
import { AccountingService } from "@/services/accounting.service";
import { authenticate } from "@/middleware/authenticate";
import { authorize } from "@/middleware/authorize";
import { z } from "zod";

const router = Router();

const voucherLineSchema = z.object({
  ledger_id: z.string().uuid(),
  dr_cr: z.enum(["dr", "cr"]),
  amount: z.union([z.string(), z.number()]),
  narration: z.string().optional()
});

const createVoucherSchema = z.object({
  voucher_type: z.enum(["RECEIPT", "PAYMENT", "JOURNAL", "CONTRA"]),
  voucher_date: z.string(),
  narration: z.string().optional(),
  lines: z.array(voucherLineSchema).min(2)
});

const updateVoucherSchema = z.object({
  narration: z.string().optional(),
  lines: z.array(voucherLineSchema).min(2)
});

const createGroupSchema = z.object({
  name: z.string().min(1),
  parent_group_id: z.string().uuid().optional(),
  nature: z.enum(["asset", "liability", "income", "expense", "capital"])
});

const updateGroupSchema = z.object({
  name: z.string().min(1).optional(),
  parent_group_id: z.string().uuid().optional()
});

const createLedgerSchema = z.object({
  name: z.string().min(1),
  group_id: z.string().uuid(),
  opening_balance: z.union([z.string(), z.number()]),
  opening_balance_type: z.enum(["dr", "cr"])
});

const updateLedgerSchema = z.object({
  name: z.string().min(1).optional(),
  group_id: z.string().uuid().optional()
});

/**
 * Groups
 */
router.get("/groups", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const groups = await AccountingService.listGroups();
    res.json({ success: true, data: groups });
  } catch (err) { next(err); }
});

router.post("/groups", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = createGroupSchema.parse(req.body);
    const group = await AccountingService.createGroup({
      name: body.name,
      parent_group_id: body.parent_group_id,
      nature: body.nature,
      created_by: req.user?.id as string
    });
    res.status(201).json({ success: true, data: group });
  } catch (err) { next(err); }
});

router.put("/groups/:id", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = updateGroupSchema.parse(req.body);
    const group = await AccountingService.updateGroup(req.params.id as string, {
      name: body.name,
      parent_group_id: body.parent_group_id
    });
    res.json({ success: true, data: group });
  } catch (err) { next(err); }
});

router.delete("/groups/:id", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    await AccountingService.deleteGroup(req.params.id as string);
    res.json({ success: true, message: "Group deleted successfully" });
  } catch (err) { next(err); }
});

/**
 * Ledgers
 */
router.get("/ledgers", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const ledgers = await AccountingService.listLedgers();
    res.json({ success: true, data: ledgers });
  } catch (err) { next(err); }
});

router.post("/ledgers", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = createLedgerSchema.parse(req.body);
    const ledger = await AccountingService.createLedger({
      name: body.name,
      group_id: body.group_id,
      opening_balance: body.opening_balance,
      opening_balance_type: body.opening_balance_type,
      created_by: req.user?.id as string
    });
    res.status(201).json({ success: true, data: ledger });
  } catch (err) { next(err); }
});

router.put("/ledgers/:id", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = updateLedgerSchema.parse(req.body);
    const ledger = await AccountingService.updateLedger(req.params.id as string, {
      name: body.name,
      group_id: body.group_id
    });
    res.json({ success: true, data: ledger });
  } catch (err) { next(err); }
});

router.delete("/ledgers/:id", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    await AccountingService.deleteLedger(req.params.id as string);
    res.json({ success: true, message: "Ledger deleted successfully" });
  } catch (err) { next(err); }
});

router.get("/ledgers/:id/transactions", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const { from_date, to_date } = req.query;
    const transactions = await AccountingService.getLedgerTransactions(
      req.params.id as string,
      from_date as string,
      to_date as string
    );
    res.json({ success: true, data: transactions });
  } catch (err) { next(err); }
});

/**
 * Vouchers
 */
router.post("/vouchers", authenticate, authorize(["CASHIER", "ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = createVoucherSchema.parse(req.body);
    const voucher = await AccountingService.createVoucher({
      voucher_type: body.voucher_type,
      voucher_date: body.voucher_date,
      narration: body.narration,
      lines: body.lines.map((l: any) => ({
        ledger_id: l.ledger_id,
        dr_cr: l.dr_cr,
        amount: l.amount,
        narration: l.narration
      })),
      created_by: req.user?.id as string
    });
    res.status(201).json({ success: true, data: voucher });
  } catch (err) { next(err); }
});

router.get("/vouchers", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const filters = {
      voucher_type: req.query.voucher_type,
      status: req.query.status,
      from_date: req.query.from_date as string,
      to_date: req.query.to_date as string,
      page: parseInt(req.query.page as string || "1"),
      limit: parseInt(req.query.limit as string || "50")
    };
    const result = await AccountingService.listVouchers(filters);
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
});

router.get("/vouchers/:id", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const voucher = await AccountingService.getVoucher(req.params.id as string);
    res.json({ success: true, data: voucher });
  } catch (err) { next(err); }
});

router.put("/vouchers/:id", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const body = updateVoucherSchema.parse(req.body);
    const voucher = await AccountingService.updateVoucher(req.params.id as string, {
      narration: body.narration,
      lines: body.lines.map((l: any) => ({
        ledger_id: l.ledger_id,
        dr_cr: l.dr_cr,
        amount: l.amount,
        narration: l.narration
      })),
      changed_by: req.user?.id as string
    });
    res.json({ success: true, data: voucher });
  } catch (err) { next(err); }
});

router.post("/vouchers/:id/post", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    await AccountingService.postVoucher(req.params.id as string, req.user?.id as string);
    res.json({ success: true, message: "Voucher posted successfully" });
  } catch (err) { next(err); }
});

router.delete("/vouchers/:id", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    await AccountingService.deleteVoucher(req.params.id as string, req.user?.id as string);
    res.json({ success: true, message: "Voucher deleted successfully" });
  } catch (err) { next(err); }
});

/**
 * Reports
 */
router.get("/reports/daybook", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const { from_date, to_date } = req.query;
    if (!from_date || !to_date) throw { status: 400, message: "from_date and to_date are required" };
    const report = await AccountingService.getDaybook(from_date as string, to_date as string);
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

router.get("/reports/cashbook", authenticate, authorize(["ACCOUNTANT", "ADMIN"]), async (req, res, next) => {
  try {
    const { from_date, to_date } = req.query;
    if (!from_date || !to_date) throw { status: 400, message: "from_date and to_date are required" };
    const transactions = await AccountingService.getCashbook(from_date as string, to_date as string);
    res.json({ success: true, data: transactions });
  } catch (err) { next(err); }
});

router.get("/reports/trial-balance", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    const { financial_year_id } = req.query;
    const report = await AccountingService.getTrialBalance(financial_year_id as string);
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

router.get("/reports/pl", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    const report = await AccountingService.getPLReport();
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

router.get("/reports/balance-sheet", authenticate, authorize(["ADMIN"]), async (req, res, next) => {
  try {
    const report = await AccountingService.getBalanceSheet();
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

export default router;
