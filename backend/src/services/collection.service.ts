import { SessionStatus, SessionType, SessionTime, EntryStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { Server } from "socket.io";

export class CollectionService {
  /**
   * Sessions
   */

  static async createSession(data: {
    route_id: string;
    session_type: SessionType;
    session_time: SessionTime;
    assigned_employee_id: string;
    assigned_by: string;
  }) {
    return prisma.collectionSession.create({
      data: {
        route_id: data.route_id,
        session_type: data.session_type,
        session_time: data.session_time,
        assigned_employee_id: data.assigned_employee_id,
        assigned_by: data.assigned_by,
        status: "PENDING",
        total_collected: 0,
        penalty_collected: 0,
      },
    });
  }

  static async startSession(id: string, employeeId: string) {
    const session = await prisma.collectionSession.findUnique({ where: { id } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };
    if (session.assigned_employee_id !== employeeId) {
      throw { status: 403, message: "This session is not assigned to you", code: "FORBIDDEN" };
    }
    if (session.status !== "PENDING") {
      throw { status: 400, message: "Only PENDING sessions can be started", code: "INVALID_STATUS" };
    }

    return prisma.collectionSession.update({
      where: { id },
      data: {
        status: "ACTIVE",
        started_at: new Date(),
      },
    });
  }

  static async endSession(id: string, employeeId: string) {
    const session = await prisma.collectionSession.findUnique({ where: { id } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };
    if (session.assigned_employee_id !== employeeId) {
      throw { status: 403, message: "This session is not assigned to you", code: "FORBIDDEN" };
    }
    if (session.status !== "ACTIVE") {
      throw { status: 400, message: "Only ACTIVE sessions can be ended", code: "INVALID_STATUS" };
    }

    return prisma.collectionSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        ended_at: new Date(),
      },
    });
  }

  static async forceEndSession(id: string, forceEndedBy: string) {
    const session = await prisma.collectionSession.findUnique({ where: { id } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };

    return prisma.collectionSession.update({
      where: { id },
      data: {
        status: "FORCE_ENDED",
        ended_at: new Date(),
        force_ended_by: forceEndedBy,
      },
    });
  }

  static async listSessions(filters: {
    route_id?: string;
    session_date?: string;
    status?: SessionStatus;
  }) {
    const where: any = {};
    if (filters.route_id) where.route_id = filters.route_id;
    if (filters.status) where.status = filters.status;
    if (filters.session_date) {
      const date = new Date(filters.session_date);
      where.session_date = {
        gte: new Date(date.setHours(0, 0, 0, 0)),
        lt: new Date(date.setHours(23, 59, 59, 999)),
      };
    }

    const sessions = await prisma.collectionSession.findMany({
      where,
      orderBy: { created_at: "desc" },
    });

    return sessions.map((s) => ({
      id: s.id,
      route_id: s.route_id,
      session_type: s.session_type,
      session_time: s.session_time,
      assigned_employee_id: s.assigned_employee_id,
      assigned_by: s.assigned_by,
      status: s.status,
      started_at: s.started_at,
      ended_at: s.ended_at,
      force_ended_by: s.force_ended_by,
      session_date: s.session_date,
      created_at: s.created_at,
      total_collected: s.total_collected.toString(),
      penalty_collected: s.penalty_collected.toString(),
    }));
  }

  /**
   * Entries
   */

  static async submitEntry(
    sessionId: string,
    employeeId: string,
    data: {
      loan_account_id: string;
      entry_type: string;
      amount_collected: string | number;
      refused_to_pay: boolean;
      employee_lat?: number;
      employee_lng?: number;
    }
  ) {
    const session = await prisma.collectionSession.findUnique({ where: { id: sessionId } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };
    if (session.assigned_employee_id !== employeeId) {
      throw { status: 403, message: "This session is not assigned to you", code: "FORBIDDEN" };
    }
    if (session.status !== "ACTIVE") {
      throw { status: 400, message: "Session is not active", code: "SESSION_INACTIVE" };
    }

    return prisma.$transaction(async (tx) => {
      // 1. Create entry
      const entry = await tx.collectionEntry.create({
        data: {
          session_id: sessionId,
          loan_account_id: data.loan_account_id,
          entry_type: data.entry_type,
          amount_collected: data.amount_collected,
          refused_to_pay: data.refused_to_pay,
          employee_lat: data.employee_lat,
          employee_lng: data.employee_lng,
          status: "PENDING",
        },
      });

      // 2. Update session total
      await tx.collectionSession.update({
        where: { id: sessionId },
        data: {
          total_collected: { increment: data.amount_collected },
        },
      });

      return {
        ...entry,
        amount_collected: entry.amount_collected.toString(),
        penalty_amount: entry.penalty_amount?.toString() || null,
        employee_lat: entry.employee_lat?.toString() || null,
        employee_lng: entry.employee_lng?.toString() || null,
        customer_lat: entry.customer_lat?.toString() || null,
        customer_lng: entry.customer_lng?.toString() || null,
        gps_distance_metres: entry.gps_distance_metres?.toString() || null,
      };
    });
  }

  static async verifyEntry(id: string, cashierId: string) {
    const entry = await prisma.collectionEntry.findUnique({ where: { id } });
    if (!entry) throw { status: 404, message: "Entry not found", code: "NOT_FOUND" };

    const updated = await prisma.collectionEntry.update({
      where: { id },
      data: {
        status: "VERIFIED",
        verified_by: cashierId,
        verified_at: new Date(),
      },
    });

    return {
      id: updated.id,
      session_id: updated.session_id,
      loan_account_id: updated.loan_account_id,
      entry_type: updated.entry_type,
      refused_to_pay: updated.refused_to_pay,
      status: updated.status,
      verified_by: updated.verified_by,
      verified_at: updated.verified_at,
      collection_date: updated.collection_date,
      created_at: updated.created_at,
      amount_collected: updated.amount_collected.toString(),
      penalty_amount: updated.penalty_amount?.toString() || null,
      employee_lat: updated.employee_lat?.toString() || null,
      employee_lng: updated.employee_lng?.toString() || null,
      customer_lat: updated.customer_lat?.toString() || null,
      customer_lng: updated.customer_lng?.toString() || null,
      gps_distance_metres: updated.gps_distance_metres?.toString() || null,
      gps_flagged: updated.gps_flagged,
    };
  }

  static async postAllSessionEntries(sessionId: string, postedBy: string) {
    // Step 1 — Validate
    const session = await prisma.collectionSession.findUnique({ where: { id: sessionId } });
    if (!session) throw { status: 404, message: "Session not found", code: "NOT_FOUND" };
    if (session.status !== "COMPLETED" && session.status !== "FORCE_ENDED") {
      throw { status: 400, message: "Session must be completed before posting", code: "INVALID_STATUS" };
    }

    const entries = await prisma.collectionEntry.findMany({ where: { session_id: sessionId } });

    const unverifiedEntries = entries.filter((e) => e.status === "PENDING" && e.refused_to_pay !== true);
    if (unverifiedEntries.length > 0) {
      throw { status: 400, message: "All entries must be verified before posting", code: "UNVERIFIED_ENTRIES" };
    }

    // Step 2 — Filter entries to post
    const entriesToPost = entries.filter(
      (e) => e.refused_to_pay !== true && Number(e.amount_collected) > 0 && e.status !== "POSTED"
    );

    if (entriesToPost.length === 0) {
      return { posted_count: 0, total_amount: "0.00" };
    }

    // Step 3 — Get shared references
    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) throw new Error("Active financial year not found");

    // Step 4 — Transaction
    const entriesPosted = await prisma.$transaction(async (tx) => {
      const cashLedger = await tx.ledger.findFirst({ where: { name: "Cash-in-Hand" } });
      if (!cashLedger) throw new Error("Cash ledger 'Cash-in-Hand' not found");

      const penaltyIncomeLedger = await tx.ledger.findFirst({ where: { name: "Penalty Income" } });
      if (!penaltyIncomeLedger) throw new Error("Penalty Income ledger not found");

      const posted = [];

      for (const entry of entriesToPost) {
        // A. Load loan account
        const loan = await tx.loanAccount.findUnique({ where: { id: entry.loan_account_id } });
        if (!loan) throw new Error(`Loan account not found for entry ${entry.id}`);

        // B. Load loan's linked ledger
        if (!loan.ledger_id) throw new Error(`Loan account ${loan.id} does not have a linked ledger`);
        const loanLedger = await tx.ledger.findUnique({ where: { id: loan.ledger_id } });
        if (!loanLedger) throw new Error(`Ledger not found for loan ${loan.id}`);


        // C. Generate voucher number
        const fyShort = fy.year_label.replace("-", "").slice(2);
        const existingCount = await tx.voucher.count({
          where: {
            financial_year_id: fy.id,
            voucher_type: "RECEIPT"
          }
        });
        const voucherNumber = `RV-${fyShort}-${String(existingCount + 1).padStart(3, "0")}`;

        // D. Create Voucher
        const voucher = await tx.voucher.create({
          data: {
            voucher_number: voucherNumber,
            voucher_type: "RECEIPT",
            voucher_date: new Date(),
            financial_year_id: fy.id,
            total_amount: entry.amount_collected,
            narration: entry.entry_type === "penalty"
              ? `Penalty - ${loan.loan_account_number}`
              : `Collection - ${loan.loan_account_number}`,
            status: "POSTED",
            source_module: "collection",
            source_id: entry.id,
            created_by: postedBy,
            posted_by: postedBy,
            posted_at: new Date()
          }
        });

        // E. Create VoucherLine 1 (DR Cash)
        await tx.voucherLine.create({
          data: {
            voucher_id: voucher.id,
            ledger_id: cashLedger.id,
            dr_cr: "dr",
            amount: entry.amount_collected,
            sort_order: 1
          }
        });

        // F. Determine CR ledger
        if (entry.entry_type !== "penalty" && !loan.ledger_id) {
          throw new Error(`Loan account ${loan.id} does not have a linked ledger`);
        }
        const crLedgerId = entry.entry_type === "penalty" ? penaltyIncomeLedger.id : (loan.ledger_id as string);

        // G. Create VoucherLine 2 (CR)
        await tx.voucherLine.create({
          data: {
            voucher_id: voucher.id,
            ledger_id: crLedgerId,
            dr_cr: "cr",
            amount: entry.amount_collected,
            sort_order: 2
          }
        });

        // H. Update Cash ledger balance (DR)
        const newCashBalance = new Decimal(cashLedger.current_balance.toString()).plus(entry.amount_collected.toString()).toDecimalPlaces(2);
        await tx.ledger.update({
          where: { id: cashLedger.id },
          data: { current_balance: newCashBalance }
        });
        cashLedger.current_balance = newCashBalance as any; // Update local ref for next iteration

        // I. Update CR ledger balance (CR)
        if (entry.entry_type === "penalty") {
          const newPenaltyBalance = new Decimal(penaltyIncomeLedger.current_balance.toString()).plus(entry.amount_collected.toString()).toDecimalPlaces(2);
          await tx.ledger.update({
            where: { id: penaltyIncomeLedger.id },
            data: { current_balance: newPenaltyBalance }
          });
          penaltyIncomeLedger.current_balance = newPenaltyBalance as any; // Update local ref
        } else {
          const newLoanLedgerBalance = new Decimal(loanLedger.current_balance.toString()).minus(entry.amount_collected.toString()).toDecimalPlaces(2);
          await tx.ledger.update({
            where: { id: loanLedger.id },
            data: { current_balance: newLoanLedgerBalance }
          });
        }

        // J. For installment entries only
        if (entry.entry_type !== "penalty") {
          await tx.loanAccount.update({
            where: { id: loan.id },
            data: {
              outstanding_balance: new Decimal(loan.outstanding_balance.toString()).minus(entry.amount_collected.toString()).toDecimalPlaces(2),
              total_collected: new Decimal(loan.total_collected.toString()).plus(entry.amount_collected.toString()).toDecimalPlaces(2)
            }
          });
        }

        // K. Update CollectionEntry
        const updatedEntry = await tx.collectionEntry.update({
          where: { id: entry.id },
          data: { status: "POSTED", posted_by: postedBy, posted_at: new Date() }
        });

        // L. Create VoucherAudit
        await tx.voucherAudit.create({
          data: {
            voucher_id: voucher.id,
            action: "posted",
            changed_by: postedBy,
            changed_at: new Date()
          }
        });

        posted.push(updatedEntry);
      }
      return posted;
    });

    // Step 5 — Return
    return {
      posted_count: entriesPosted.length,
      total_amount: entriesPosted
        .reduce((sum, e) => new Decimal(sum).plus(e.amount_collected.toString()), new Decimal(0))
        .toFixed(2)
    };
  }

  static async transferToPending(
    collectionEntryId: string,
    targetPendingSessionId: string,
    requestedBy: string,
    io: Server
  ) {
    const entry = await prisma.collectionEntry.findUnique({
      where: { id: collectionEntryId },
      include: { session: true }
    });

    if (!entry) throw { status: 404, message: "Entry not found", code: "NOT_FOUND" };
    if (entry.session.status !== "ACTIVE" || entry.session.session_type !== "COLLECTION") {
      throw { status: 400, message: "Source session must be active COLLECTION type", code: "INVALID_SOURCE" };
    }

    const targetSession = await prisma.collectionSession.findUnique({
      where: { id: targetPendingSessionId }
    });

    if (!targetSession || targetSession.status !== "ACTIVE" || targetSession.session_type !== "PENDING") {
      throw { status: 400, message: "Target session must be active PENDING type", code: "INVALID_TARGET" };
    }

    if (entry.session.route_id !== targetSession.route_id) {
      throw { status: 400, message: "Sessions must be on the same route", code: "ROUTE_MISMATCH" };
    }

    const loan = await prisma.loanAccount.findUnique({
      where: { id: entry.loan_account_id },
      select: { customer_id: true }
    });
    if (!loan) throw { status: 404, message: "Loan account not found", code: "NOT_FOUND" };

    await prisma.$transaction(async (tx) => {
      // 1. Mark entry as TRANSFERRED (tag logic)
      await tx.collectionEntry.update({
        where: { id: collectionEntryId },
        data: {
          transferred_to_session_id: targetPendingSessionId
        }
      });

      // 2. Create in target Pending List
      await tx.pendingCollectionList.create({
        data: {
          session_id: targetPendingSessionId,
          loan_account_id: entry.loan_account_id,
          customer_id: loan.customer_id,
          added_by: requestedBy,
          status: "ACTIVE"
        }
      });
    });

    // Emit Socket.IO
    io.to(`session_${targetPendingSessionId}`).emit("customer_transferred_to_pending", {
      loan_account_id: entry.loan_account_id,
      from_session_id: entry.session_id,
      to_session_id: targetPendingSessionId
    });

    io.to("manager_updates").emit("customer_transferred_to_pending", {
      loan_account_id: entry.loan_account_id,
      from_session_id: entry.session_id,
      to_session_id: targetPendingSessionId
    });

    return { success: true };
  }
}
