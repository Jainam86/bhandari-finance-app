import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { Server } from "socket.io";

export class PendingService {
  static async getPendingList(sessionId: string) {
    const list = await prisma.pendingCollectionList.findMany({
      where: { session_id: sessionId },
      include: {
        loan_account: {
          select: {
            loan_account_number: true,
            outstanding_balance: true,
            default_outstanding: true,
            customer: {
              select: {
                full_name: true,
                customer_id: true,
              },
            },
          },
        },
      },
      orderBy: { created_at: "asc" },
    });

    return list.map((item) => ({
      id: item.id,
      session_id: item.session_id,
      customer_id: item.customer_id,
      loan_account_id: item.loan_account_id,
      status: item.status,
      transferred_to_session_id: item.transferred_to_session_id,
      added_by: item.added_by,
      created_at: item.created_at,
      loan_account_number: item.loan_account.loan_account_number,
      outstanding_balance: item.loan_account.outstanding_balance.toString(),
      default_outstanding: item.loan_account.default_outstanding.toString(),
      full_name: item.loan_account.customer.full_name,
      customer_id_string: item.loan_account.customer.customer_id,
    }));
  }

  static async getSuggestedDefaulters(routeId: string) {
    const loans = await prisma.loanAccount.findMany({
      where: {
        route_id: routeId,
        status: "ACTIVE",
        OR: [{ default_outstanding: { gt: 0 } }, { defaults: { some: { cleared: false } } }],
      },
      include: {
        customer: {
          select: { full_name: true },
        },
        defaults: {
          where: { cleared: false },
        },
      },
      orderBy: { outstanding_balance: "desc" },
    });

    return loans.map((loan) => {
      const defaultTotal = loan.defaults.reduce(
        (sum, d) => sum.plus(new Decimal(d.amount.toString())),
        new Decimal(0)
      );

      return {
        id: loan.id,
        loan_account_number: loan.loan_account_number,
        customer_name: loan.customer.full_name,
        outstanding_balance: loan.outstanding_balance.toString(),
        default_total: defaultTotal.toString(),
      };
    });
  }

  static async buildPendingList(
    sessionId: string,
    items: { loan_account_id: string }[],
    managerId: string
  ) {
    const session = await prisma.collectionSession.findUnique({ where: { id: sessionId } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };
    if (session.session_type !== "PENDING") {
      throw { status: 400, message: "Session must be of type PENDING", code: "INVALID_TYPE" };
    }
    if (session.status !== "PENDING") {
      throw { status: 400, message: "Session must be in PENDING status", code: "INVALID_STATUS" };
    }

    for (const item of items) {
      const loan = await prisma.loanAccount.findUnique({
        where: { id: item.loan_account_id },
        select: { id: true, status: true, customer_id: true },
      });

      if (!loan) throw { status: 404, message: `Loan ${item.loan_account_id} not found`, code: "NOT_FOUND" };
      if (loan.status !== "ACTIVE") {
        throw { status: 400, message: `Loan ${item.loan_account_id} is not ACTIVE`, code: "INACTIVE_LOAN" };
      }

      await prisma.pendingCollectionList.upsert({
        where: {
          // Note: Since we don't have a unique constraint on (session_id, loan_account_id) yet,
          // we use findFirst then create/update, or just create if missing.
          // For simplicity and matching the "no duplicates" requirement:
          id: (await prisma.pendingCollectionList.findFirst({
            where: { session_id: sessionId, loan_account_id: item.loan_account_id }
          }))?.id || "not-found",
        },
        update: {},
        create: {
          session_id: sessionId,
          loan_account_id: item.loan_account_id,
          customer_id: loan.customer_id,
          added_by: managerId,
          status: "ACTIVE",
        },
      });
    }

    return this.getPendingList(sessionId);
  }

  static async removeFromPendingList(pendingListId: string, managerId: string) {
    const entry = await prisma.pendingCollectionList.findUnique({
      where: { id: pendingListId },
      include: { session: true },
    });

    if (!entry) throw { status: 404, message: "Entry not found", code: "NOT_FOUND" };
    if (entry.session.status !== "PENDING") {
      throw { status: 400, message: "Cannot remove from an active or completed session", code: "INVALID_STATUS" };
    }

    await prisma.pendingCollectionList.delete({ where: { id: pendingListId } });
    return { success: true };
  }

  static async transferToCollection(
    pendingListId: string,
    targetSessionId: string,
    requestedBy: string,
    io: Server
  ) {
    const sourceEntry = await prisma.pendingCollectionList.findUnique({
      where: { id: pendingListId },
      include: { session: true },
    });

    if (!sourceEntry || sourceEntry.status !== "ACTIVE") {
      throw { status: 400, message: "Source entry must be active", code: "INVALID_ENTRY" };
    }
    if (sourceEntry.session.status !== "ACTIVE" || sourceEntry.session.session_type !== "PENDING") {
      throw { status: 400, message: "Source session must be active PENDING type", code: "INVALID_SOURCE" };
    }

    const targetSession = await prisma.collectionSession.findUnique({
      where: { id: targetSessionId },
    });

    if (!targetSession || targetSession.status !== "ACTIVE" || targetSession.session_type !== "COLLECTION") {
      throw { status: 400, message: "Target session must be active COLLECTION type", code: "INVALID_TARGET" };
    }

    if (sourceEntry.session.route_id !== targetSession.route_id) {
      throw { status: 400, message: "Sessions must be on the same route", code: "ROUTE_MISMATCH" };
    }

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update source
      const upd = await tx.pendingCollectionList.update({
        where: { id: pendingListId },
        data: {
          status: "TRANSFERRED",
          transferred_to_session_id: targetSessionId,
        },
      });

      // 2. Create in target (Collection sessions use PendingCollectionList for transferred customers)
      await tx.pendingCollectionList.create({
        data: {
          session_id: targetSessionId,
          loan_account_id: sourceEntry.loan_account_id,
          customer_id: sourceEntry.customer_id,
          added_by: requestedBy,
          status: "ACTIVE",
        },
      });

      return upd;
    });

    // Emit Socket.IO
    io.to(`session_${targetSessionId}`).emit("customer_transferred_back", {
      loan_account_id: sourceEntry.loan_account_id,
      from_session_id: sourceEntry.session_id,
      to_session_id: targetSessionId,
    });
    
    // Also notify Manager room
    io.to("manager_updates").emit("customer_transferred_back", {
      loan_account_id: sourceEntry.loan_account_id,
      from_session_id: sourceEntry.session_id,
      to_session_id: targetSessionId,
    });

    return this.getPendingList(targetSessionId);
  }
}
