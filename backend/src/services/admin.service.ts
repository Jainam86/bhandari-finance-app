import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { Server } from "socket.io";
import { NotificationService } from "./notification.service";
import { VoucherType } from "@prisma/client";

export class AdminService {
  /**
   * Dashboard & Analytics
   */
  static async getAdminDashboard() {
    const today = new Date();
    const startOfDay = new Date(new Date(today).setHours(0, 0, 0, 0));
    const endOfDay = new Date(new Date(today).setHours(23, 59, 59, 999));

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // 1. Interest Income this month
    const interestLedger = await prisma.ledger.findUnique({ where: { code: "INTEREST_INCOME" } });
    let totalInterestIncome = new Decimal(0);
    if (interestLedger) {
      const interestLines = await prisma.voucherLine.findMany({
        where: {
          ledger_id: interestLedger.id,
          dr_cr: "cr",
          voucher: {
            status: "POSTED",
            voucher_date: { gte: startOfMonth }
          }
        }
      });
      totalInterestIncome = interestLines.reduce((sum, l) => sum.plus(new Decimal(l.amount.toString())), new Decimal(0));
    }

    // 2. Todays total collection
    const todaysCollection = await prisma.collectionEntry.aggregate({
      where: {
        status: { in: ["VERIFIED", "POSTED"] },
        collection_date: { gte: startOfDay, lte: endOfDay }
      },
      _sum: { amount_collected: true }
    });

    // 3. Cash in Hand
    const cashLedger = await prisma.ledger.findUnique({ where: { code: "CASH_IN_HAND" } });
    const cashBalance = cashLedger?.current_balance.toString() || "0.00";

    // 4. Outstanding & Defaults
    const aggregates = await prisma.loanAccount.aggregate({
      where: { status: "ACTIVE" },
      _sum: { outstanding_balance: true, default_outstanding: true }
    });

    // 5. Active sessions count
    const activeSessions = await prisma.collectionSession.count({
      where: { status: "ACTIVE" }
    });

    return {
      total_interest_income_this_month: totalInterestIncome.toString(),
      todays_total_collection: todaysCollection._sum.amount_collected?.toString() || "0.00",
      cash_in_hand: cashBalance,
      total_outstanding_loans: aggregates._sum.outstanding_balance?.toString() || "0.00",
      total_defaults: aggregates._sum.default_outstanding?.toString() || "0.00",
      active_sessions_count: activeSessions
    };
  }

  /**
   * Approvals Queue
   */
  static async getApprovalsQueue() {
    const newCustomers = await prisma.customer.count({ where: { approved_by: null } });
    const newLoans = await prisma.loanAccount.count({ where: { approved_by: null } });
    const newEmployees = await prisma.employee.count({ where: { approved_by: null } });

    // Financial Year check
    const activeFy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    let yearEndClosing = false;
    if (activeFy) {
      const today = new Date();
      if (today > activeFy.end_date) {
        yearEndClosing = true;
      }
    }

    return {
      new_customers: newCustomers,
      new_loans: newLoans,
      new_employees: newEmployees,
      year_end_closing: yearEndClosing
    };
  }

  /**
   * Status updates & Notifications
   */
  static async approveCustomer(customerId: string, adminId: string, io: Server) {
    const customer = await prisma.customer.update({
      where: { id: customerId },
      data: { approved_by: adminId }
    });

    await NotificationService.sendNotification({
      recipient_id: customer.created_by,
      type: "APPROVAL",
      title: "Customer Approved",
      body: `Customer ${customer.full_name} has been approved by administrator.`,
      related_entity_type: "customer",
      related_entity_id: customer.id
    }, io);

    return customer;
  }

  static async approveLoan(loanAccountId: string, adminId: string, io: Server) {
    const loan = await prisma.loanAccount.findUnique({
      where: { id: loanAccountId },
      include: { customer: true }
    });
    if (!loan) throw { status: 404, message: "Loan account not found", code: "NOT_FOUND" };

    const cashLedger = await prisma.ledger.findUnique({ where: { code: "CASH_IN_HAND" } });
    const interestLedger = await prisma.ledger.findUnique({ where: { code: "INTEREST_INCOME" } });
    const loanAccountLedger = await prisma.ledger.findUnique({ where: { id: loan.ledger_id as string } });

    if (!cashLedger || !interestLedger || !loanAccountLedger) {
      throw { status: 400, message: "Core ledgers not configured", code: "LEDGERS_NOT_CONFIGURED" };
    }

    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) throw { status: 400, message: "No active financial year found", code: "NO_ACTIVE_FY" };

    const fyShort = fy.year_label.replace("-", "").slice(2);

    return prisma.$transaction(async (tx) => {
      // 1. Update Loan status
      await tx.loanAccount.update({
        where: { id: loanAccountId },
        data: { approved_by: adminId }
      });

      // 2. Voucher 1: Disbursement (PAYMENT)
      const pCount = await tx.voucher.count({ where: { financial_year_id: fy.id, voucher_type: "PAYMENT" } });
      const pNum = `PV-${fyShort}-${String(pCount + 1).padStart(3, "0")}`;
      
      const v1 = await tx.voucher.create({
        data: {
          voucher_number: pNum,
          voucher_type: "PAYMENT",
          voucher_date: new Date(),
          financial_year_id: fy.id,
          narration: `Loan Disbursement for ${loan.loan_account_number}`,
          total_amount: loan.cash_given_to_customer,
          status: "POSTED",
          posted_by: adminId,
          posted_at: new Date(),
          source_module: "loan",
          source_id: loan.id,
          created_by: adminId
        }
      });
      await tx.voucherLine.createMany({
        data: [
          { voucher_id: v1.id, ledger_id: loanAccountLedger.id, dr_cr: "dr", amount: loan.cash_given_to_customer, sort_order: 1 },
          { voucher_id: v1.id, ledger_id: cashLedger.id, dr_cr: "cr", amount: loan.cash_given_to_customer, sort_order: 2 }
        ]
      });

      // 3. Voucher 2: Interest (JOURNAL)
      const jCount = await tx.voucher.count({ where: { financial_year_id: fy.id, voucher_type: "JOURNAL" } });
      const jNum = `JV-${fyShort}-${String(jCount + 1).padStart(3, "0")}`;
      
      const v2 = await tx.voucher.create({
        data: {
          voucher_number: jNum,
          voucher_type: "JOURNAL",
          voucher_date: new Date(),
          financial_year_id: fy.id,
          narration: `Interest Accrual for ${loan.loan_account_number}`,
          total_amount: loan.interest_amount,
          status: "POSTED",
          posted_by: adminId,
          posted_at: new Date(),
          source_module: "loan",
          source_id: loan.id,
          created_by: adminId
        }
      });
      await tx.voucherLine.createMany({
        data: [
          { voucher_id: v2.id, ledger_id: loanAccountLedger.id, dr_cr: "dr", amount: loan.interest_amount, sort_order: 1 },
          { voucher_id: v2.id, ledger_id: interestLedger.id, dr_cr: "cr", amount: loan.interest_amount, sort_order: 2 }
        ]
      });

      // Update balances (simplified here, in a real app would use postVoucher logic)
      await tx.ledger.update({ where: { id: cashLedger.id }, data: { current_balance: { decrement: loan.cash_given_to_customer } } });
      await tx.ledger.update({ where: { id: interestLedger.id }, data: { current_balance: { increment: loan.interest_amount } } });
      await tx.ledger.update({ where: { id: loanAccountLedger.id }, data: { current_balance: { increment: new Decimal(loan.cash_given_to_customer.toString()).plus(new Decimal(loan.interest_amount.toString())) } } });

      await NotificationService.sendNotification({
        recipient_id: loan.created_by,
        type: "APPROVAL",
        title: "Loan Approved",
        body: `Loan ${loan.loan_account_number} has been approved. Vouchers created.`,
        related_entity_type: "loan",
        related_entity_id: loan.id
      }, io);

      return { success: true, loan_id: loan.id };
    });
  }

  static async blacklistCustomer(customerId: string, adminId: string) {
    return prisma.$transaction(async (tx) => {
      const customer = await tx.customer.update({
        where: { id: customerId },
        data: {
          status: "BLACKLISTED",
          blacklist_override_by: adminId,
          blacklist_override_at: new Date()
        }
      });

      // Suspended state: In this project, we might just keep them in status CLOSED or restricted
      // Adding a note or logic in createLoan to prevent new loans for blacklisted customers
      
      return { success: true, customer_id: customer.id };
    });
  }
}
