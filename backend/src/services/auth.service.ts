import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { JwtLib } from "../lib/jwt";

export class AuthService {
  static async login(emp_id: string, password_plain: string) {
    const employee = await prisma.employee.findUnique({
      where: { emp_id },
    });

    if (!employee) {
      throw { status: 401, message: "Invalid credentials", code: "INVALID_CREDENTIALS" };
    }

    if (employee.status !== "ACTIVE") {
      throw { status: 403, message: "Account is inactive or terminated", code: "ACCOUNT_INACTIVE" };
    }

    const isMatch = await bcrypt.compare(password_plain, employee.password_hash);
    if (!isMatch) {
      throw { status: 401, message: "Invalid credentials", code: "INVALID_CREDENTIALS" };
    }

    // Generate tokens using new JwtLib
    const payload = {
      id: employee.id,
      emp_id: employee.emp_id,
      role: employee.role,
      full_name: employee.full_name,
    };

    const token = JwtLib.signAccessToken(payload);
    const refreshToken = JwtLib.signRefreshToken({ id: employee.id, emp_id: employee.emp_id });

    // Update last login
    await prisma.employee.update({
      where: { id: employee.id },
      data: { last_login: new Date() },
    });

    return {
      employee: {
        id: employee.id,
        emp_id: employee.emp_id,
        full_name: employee.full_name,
        role: employee.role,
      },
      token,
      refreshToken
    };
  }
}
