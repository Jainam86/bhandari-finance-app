import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { Server } from "socket.io";
import { SessionType, SessionTime } from "@prisma/client";
import { z } from "zod";
import { assignSessionSchema, applyPenaltySchema, temporaryTransferSchema } from "../routes/manager.routes";

type AssignSessionInput = z.infer<typeof assignSessionSchema>;
type ApplyPenaltyInput = z.infer<typeof applyPenaltySchema>;
type TemporaryTransferInput = z.infer<typeof temporaryTransferSchema>;

export class ManagerService {
  /**
   * Dashboard & Analytics
   */
  static async getManagerDashboard(managerId: string) {
    const today = new Date();
    const startOfDay = new Date(new Date(today).setHours(0, 0, 0, 0));
    const endOfDay = new Date(new Date(today).setHours(23, 59, 59, 999));

    const routes = await prisma.route.findMany({
      where: { manager_id: managerId }
    });
    const routeIds = routes.map(r => r.id);

    const activeSessions = await prisma.collectionSession.findMany({
      where: {
        route_id: { in: routeIds },
        status: "ACTIVE",
        session_date: { gte: startOfDay, lte: endOfDay }
      }
    });

    // We need to fetch employee names separately if not included or use include
    const activeList = await Promise.all(activeSessions.map(async s => {
      const emp = await prisma.employee.findUnique({ 
        where: { id: s.assigned_employee_id }, 
        select: { full_name: true } 
      });
      return {
        id: s.id,
        employee_name: emp?.full_name || "Unknown",
        session_type: s.session_type,
        total_collected: s.total_collected.toString()
      };
    }));

    const pendingSessions = await prisma.collectionSession.findMany({
      where: {
        route_id: { in: routeIds },
        status: "PENDING",
        session_date: { gte: startOfDay, lte: endOfDay }
      }
    });

    const pendingList = await Promise.all(pendingSessions.map(async s => {
      const emp = await prisma.employee.findUnique({ 
        where: { id: s.assigned_employee_id }, 
        select: { full_name: true } 
      });
      return {
        id: s.id,
        employee_name: emp?.full_name || "Unknown",
        session_type: s.session_type
      };
    }));

    const totalCollectedVal = activeSessions.reduce((sum, s) => sum.plus(new Decimal(s.total_collected.toString())), new Decimal(0));
    
    const refusedCount = await prisma.collectionEntry.count({
      where: {
        session: { route_id: { in: routeIds } },
        refused_to_pay: true,
        collection_date: { gte: startOfDay, lte: endOfDay }
      }
    });

    const defaultCount = await prisma.loanDefault.count({
      where: {
        loan_account: { route_id: { in: routeIds } },
        default_date: { gte: startOfDay, lte: endOfDay }
      }
    });

    return {
      total_collected_today: totalCollectedVal.toString(),
      active_sessions: activeList,
      pending_sessions: pendingList,
      refused_count: refusedCount,
      default_count: defaultCount,
      routes: routes.map(r => ({ id: r.id, name: r.route_name, code: r.route_code }))
    };
  }

  /**
   * Session Management
   */
  static async assignSession(data: AssignSessionInput, managerId: string, io: Server) {
    const route = await prisma.route.findFirst({
      where: { id: data.route_id, manager_id: managerId }
    });
    if (!route) throw { status: 403, message: "Route not assigned to you", code: "FORBIDDEN" };

    const emp = await prisma.employee.findUnique({ where: { id: data.assigned_employee_id } });
    if (!emp || emp.status !== "ACTIVE") throw { status: 400, message: "Employee not active or not found", code: "INVALID_EMPLOYEE" };

    const date = new Date(data.session_date);
    const start = new Date(new Date(date).setHours(0, 0, 0, 0));
    const end = new Date(new Date(date).setHours(23, 59, 59, 999));

    const existing = await prisma.collectionSession.findFirst({
      where: {
        route_id: data.route_id,
        session_type: data.session_type as SessionType,
        session_time: data.session_time as SessionTime,
        session_date: { gte: start, lte: end }
      }
    });
    if (existing) throw { status: 400, message: "Session already exists for this time slot", code: "DUPLICATE_SESSION" };

    const session = await prisma.collectionSession.create({
      data: {
        route_id: data.route_id,
        session_type: data.session_type as SessionType,
        session_time: data.session_time as SessionTime,
        assigned_employee_id: data.assigned_employee_id,
        assigned_by: managerId,
        session_date: date,
        status: "PENDING"
      }
    });

    io.to(`employee_${data.assigned_employee_id}`).emit("session_assigned", {
      sessionId: session.id,
      sessionType: session.session_type,
      sessionTime: session.session_time,
      routeId: session.route_id
    });

    return session;
  }

  /**
   * Penalties
   */
  static async applyPenalty(data: ApplyPenaltyInput, managerId: string, io: Server) {
    const loan = await prisma.loanAccount.findUnique({
      where: { id: data.loan_account_id }
    });
    if (!loan) throw { status: 404, message: "Loan account not found", code: "NOT_FOUND" };

    const route = await prisma.route.findFirst({
      where: { id: loan.route_id as string, manager_id: managerId }
    });
    if (!route) throw { status: 403, message: "Loan not on your route", code: "FORBIDDEN" };

    const amountDecimal = new Decimal(data.amount.toString());

    if (data.session_id) {
      // Validate session is for this route and active
      const session = await prisma.collectionSession.findUnique({
        where: { id: data.session_id }
      });
      if (!session || session.route_id !== loan.route_id) {
        throw { status: 400, message: "Invalid session for this loan route", code: "INVALID_SESSION" };
      }

      await prisma.collectionEntry.create({
        data: {
          session_id: data.session_id,
          loan_account_id: data.loan_account_id,
          entry_type: "penalty",
          amount_collected: new Decimal(0),
          penalty_amount: amountDecimal,
          penalty_set_by: managerId,
          status: "PENDING"
        }
      });

      io.to(`session_${data.session_id}`).emit("penalty_applied", {
        loan_account_id: data.loan_account_id,
        amount: data.amount
      });
    } else {
      // No session_id provided -> Create LoanDefault and update LoanAccount
      await prisma.$transaction(async (tx) => {
        await tx.loanDefault.create({
          data: {
            loan_account_id: data.loan_account_id,
            default_date: new Date(),
            amount: amountDecimal,
            cleared: false
          }
        });

        await tx.loanAccount.update({
          where: { id: data.loan_account_id },
          data: {
            default_outstanding: { increment: amountDecimal }
          }
        });
      });

      // Emit to route room if any
      io.to(`route_${loan.route_id}`).emit("penalty_applied", {
        loan_account_id: data.loan_account_id,
        amount: data.amount
      });
    }

    return { success: true, penalty_amount: data.amount.toString() };
  }

  /**
   * Temporary Transfers
   */
  static async temporaryRouteTransfer(data: TemporaryTransferInput, managerId: string) {
    const loan = await prisma.loanAccount.findUnique({ where: { id: data.loan_account_id } });
    if (!loan) throw { status: 404, message: "Loan not found", code: "NOT_FOUND" };

    const fromRoute = await prisma.route.findFirst({ where: { id: loan.route_id as string, manager_id: managerId } });
    if (!fromRoute) throw { status: 403, message: "Loan not on your route", code: "FORBIDDEN" };

    const transferDate = new Date(data.transfer_date);
    const today = new Date();
    if (transferDate.toDateString() !== today.toDateString()) {
      throw { status: 400, message: "Temporary transfers must be for today only", code: "INVALID_DATE" };
    }

    await prisma.loanAccount.update({
      where: { id: data.loan_account_id },
      data: {
        temp_original_route_id: loan.route_id,
        route_id: data.to_route_id
      }
    });

    return { success: true };
  }

  /**
   * Route Progress
   */
  static async getRouteProgress(routeId: string, managerId: string) {
    const route = await prisma.route.findFirst({ where: { id: routeId, manager_id: managerId } });
    if (!route) throw { status: 403, message: "Route not assigned to you", code: "FORBIDDEN" };

    const today = new Date();
    const start = new Date(new Date(today).setHours(0, 0, 0, 0));
    const end = new Date(new Date(today).setHours(23, 59, 59, 999));

    const sessions = await prisma.collectionSession.findMany({
      where: {
        route_id: routeId,
        session_date: { gte: start, lte: end }
      }
    });

    const progressList = await Promise.all(sessions.map(async s => {
      const emp = await prisma.employee.findUnique({ 
        where: { id: s.assigned_employee_id }, 
        select: { full_name: true } 
      });
      
      const visitedCount = await prisma.collectionEntry.count({ 
        where: { session_id: s.id } 
      });
      
      let totalToVisit = 0;
      if (s.session_type === "PENDING") {
        totalToVisit = await prisma.pendingCollectionList.count({ where: { session_id: s.id } });
      } else {
        totalToVisit = await prisma.loanAccount.count({ where: { route_id: routeId, status: "ACTIVE" } });
      }

      const refusedCount = await prisma.collectionEntry.count({
        where: { session_id: s.id, refused_to_pay: true }
      });

      return {
        session_id: s.id,
        employee_name: emp?.full_name || "Unknown",
        session_type: s.session_type,
        status: s.status,
        visited: visitedCount,
        total: totalToVisit,
        refused: refusedCount,
        total_collected: s.total_collected.toString()
      };
    }));

    return {
      route_name: route.route_name,
      progress: progressList
    };
  }
}
