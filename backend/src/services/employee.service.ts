import { Role, EmpStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS) || 12;

export class EmployeeService {
  
  private static async generateNextEmployeeId(): Promise<string> {
    const last = await prisma.employee.findFirst({
      orderBy: { created_at: "desc" },
      select: { emp_id: true }
    });
    if (!last?.emp_id) return "EMP001";
    const match = last.emp_id.match(/^EMP(\d+)$/);
    if (!match || !match[1]) throw new Error(`Invalid emp_id format: ${last.emp_id}`);
    return `EMP${String(parseInt(match[1], 10) + 1).padStart(3, "0")}`;
  }

  static async createEmployee(data: any, createdBy: string) {
    // Check if emp_id must be auto-generated
    // Format: EMP001...
    // Simply fetch total employees count and generate for POC
    const emp_id = await EmployeeService.generateNextEmployeeId();
    
    const hashedPassword = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

    const employee = await prisma.employee.create({
      data: {
        emp_id,
        full_name: data.full_name,
        dob: data.dob ? new Date(data.dob) : null,
        phone_numbers: data.phone_numbers,
        house_address: data.house_address,
        shop_address: data.shop_address,
        house_location: data.house_location,
        shop_location: data.shop_location,
        joining_date: new Date(data.joining_date),
        religion: data.religion,
        notes: data.notes,
        role: data.role as Role,
        password_hash: hashedPassword,
        created_by: createdBy,
        status: "INACTIVE" // Per TRD, Admin approval required eventually, but for test POC setting Active or returning. 
                           // Actually TRD says Owner gives final approval. We set INACTIVE initially.
      }
    });

    return employee;
  }

  static async getEmployeeById(id: string) {
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        role_history: { orderBy: { changed_at: 'desc' } }
      }
    });
    
    if(!employee) throw { status: 404, message: "Employee not found", code: "NOT_FOUND" };

    // Never return password hash
    const { password_hash, ...safeEmployee } = employee;
    return safeEmployee;
  }

  static async listEmployees() {
    const employees = await prisma.employee.findMany({
      select: {
        id: true,
        emp_id: true,
        full_name: true,
        role: true,
        status: true,
        phone_numbers: true
      }
    });
    return employees;
  }

  static async changeRole(employeeId: string, newRole: Role, changedBy: string, notes?: string) {
    return prisma.$transaction(async (tx: any) => {
      const employee = await tx.employee.findUnique({ where: { id: employeeId } });
      if (!employee) throw { status: 404, message: "Employee not found", code: "NOT_FOUND" };

      if (employee.role === newRole) {
         throw { status: 400, message: "Employee already has this role", code: "NO_CHANGE" };
      }

      const previousRole = employee.role;

      // Update employee
      const updated = await tx.employee.update({
        where: { id: employeeId },
        data: { role: newRole }
      });

      // Record History
      await tx.employeeRoleHistory.create({
        data: {
          employee_id: employeeId,
          previous_role: previousRole,
          new_role: newRole,
          changed_by: changedBy,
          notes: notes || "Role changed manually"
        }
      });

      return updated;
    });
  }

  static async updateEmployee(id: string, updates: any) {
    return prisma.employee.update({
      where: { id },
      data: {
        full_name: updates.full_name,
        dob: updates.dob ? new Date(updates.dob) : undefined,
        phone_numbers: updates.phone_numbers,
        house_address: updates.house_address,
        shop_address: updates.shop_address,
        house_location: updates.house_location,
        shop_location: updates.shop_location,
        joining_date: updates.joining_date ? new Date(updates.joining_date) : undefined,
        religion: updates.religion,
        notes: updates.notes,
      }
    });
  }
}
