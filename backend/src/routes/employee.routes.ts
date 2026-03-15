import { Router, Request, Response, NextFunction } from "express";
import { EmployeeService } from "../services/employee.service";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";
import { employeeCreateSchema, employeeUpdateSchema, changeRoleSchema } from "../../../shared/zod-schemas";

const router = Router();

// List
router.get("/", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employees = await EmployeeService.listEmployees();
    res.json({ success: true, data: employees });
  } catch(err) { next(err); }
});

// Create
router.post("/", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), validate(employeeCreateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const creatorId = req.user?.id as string;
    const emp = await EmployeeService.createEmployee(req.body, creatorId);
    res.status(201).json({ success: true, data: emp });
  } catch(err) { next(err); }
});

// Detail
router.get("/:id", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const emp = await EmployeeService.getEmployeeById(req.params.id as string);
    res.json({ success: true, data: emp });
  } catch(err) { next(err); }
});

// Update (Admin Only)
router.put("/:id", authenticate, authorize(["ADMIN"]), validate(employeeUpdateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const emp = await EmployeeService.updateEmployee(req.params.id as string, req.body);
    res.json({ success: true, data: emp });
  } catch(err) { next(err); }
});

// Change Role
router.post("/:id/role", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), validate(changeRoleSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const changerId = req.user?.id as string;
    const emp = await EmployeeService.changeRole(req.params.id as string, req.body.new_role, changerId, req.body.notes);
    res.json({ success: true, data: emp });
  } catch(err) { next(err); }
});

// Role History
router.get("/:id/role-history", authenticate, authorize(["ADMIN", "ACCOUNTANT"]), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const emp = await EmployeeService.getEmployeeById(req.params.id as string);
    res.json({ success: true, data: emp.role_history });
  } catch(err) { next(err); }
});

export default router;
