import { LoanStatus, RepaymentType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class LoanService {
  private static async generateNextLoanNumber(): Promise<string> {
    const last = await prisma.loanAccount.findFirst({
      orderBy: { created_at: "desc" },
      select: { loan_account_number: true }
    });
    if (!last?.loan_account_number) return "LA001";
    const match = last.loan_account_number.match(/^LA(\d+)$/);
    if (!match || !match[1]) throw new Error(`Invalid loan_account_number format: ${last.loan_account_number}`);
    return `LA${String(parseInt(match[1], 10) + 1).padStart(3, "0")}`;
  }

  static async listLoans(filters: any, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (filters.status) where.status = filters.status as LoanStatus;
    if (filters.customer_id) where.customer_id = filters.customer_id;

    const [total, loans] = await prisma.$transaction([
      prisma.loanAccount.count({ where }),
      prisma.loanAccount.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: "desc" },
        include: {
          customer: {
            select: { full_name: true }
          }
        }
      })
    ]);

    return {
      metadata: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      loans: loans.map(loan => ({
        id: loan.id,
        loan_account_number: loan.loan_account_number,
        customer_id: loan.customer_id,
        loan_amount: loan.loan_amount.toString(),
        interest_rate: loan.interest_rate.toString(),
        interest_amount: loan.interest_amount.toString(),
        installment_amount: loan.installment_amount.toString(),
        tenure_days: loan.tenure_days,
        cash_given_to_customer: loan.cash_given_to_customer.toString(),
        repayment_type: loan.repayment_type,
        collection_day: loan.collection_day,
        collection_interval: loan.collection_interval,
        start_date: loan.start_date,
        expected_close_date: loan.expected_close_date,
        holiday_days: loan.holiday_days,
        status: loan.status,
        total_collected: loan.total_collected.toString(),
        outstanding_balance: loan.outstanding_balance.toString(),
        default_outstanding: loan.default_outstanding.toString(),
        route_id: loan.route_id,
        collection_order: loan.collection_order,
        ledger_id: loan.ledger_id,
        notes: loan.notes,
        created_by: loan.created_by,
        approved_by: loan.approved_by,
        created_at: loan.created_at,
        updated_at: loan.updated_at,
        customer: loan.customer
      }))
    };
  }

  static async createLoan(data: any, creatorId: string) {
    const loan_account_number = await this.generateNextLoanNumber();

    // Find active FY and Loan Group for ledger
    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) throw new Error("No active financial year found");

    const group = await prisma.accountGroup.findFirst({ 
      where: { name: { contains: "Loan", mode: "insensitive" } } 
    });
    if (!group) throw new Error("No suitable account group for loans found");

    return prisma.$transaction(async (tx) => {
      // 1. Create Ledger
      const ledger = await tx.ledger.create({
        data: {
          name: `Loan - ${loan_account_number}`,
          code: loan_account_number,
          group_id: group.id,
          financial_year_id: fy.id,
          linked_entity_type: "loan_account",
          opening_balance: 0,
          current_balance: data.loan_amount,
          created_by: creatorId,
        }
      });

      // 2. Create Loan Account
      const loan = await tx.loanAccount.create({
        data: {
          loan_account_number,
          customer_id: data.customer_id,
          loan_amount: data.loan_amount,
          interest_rate: data.interest_rate,
          interest_amount: data.interest_amount,
          installment_amount: data.installment_amount,
          tenure_days: data.tenure_days,
          cash_given_to_customer: data.cash_given_to_customer,
          repayment_type: data.repayment_type as RepaymentType,
          collection_day: data.collection_day || null,
          collection_interval: data.collection_interval || null,
          start_date: new Date(data.start_date),
          expected_close_date: data.expected_close_date ? new Date(data.expected_close_date) : null,
          holiday_days: data.holiday_days || 0,
          status: "ACTIVE",
          total_collected: 0,
          outstanding_balance: data.loan_amount,
          route_id: data.route_id || null,
          ledger_id: ledger.id,
          notes: data.notes || null,
          created_by: creatorId,
        }
      });

      return {
        id: loan.id,
        loan_account_number: loan.loan_account_number,
        customer_id: loan.customer_id,
        loan_amount: loan.loan_amount.toString(),
        interest_rate: loan.interest_rate.toString(),
        interest_amount: loan.interest_amount.toString(),
        installment_amount: loan.installment_amount.toString(),
        tenure_days: loan.tenure_days,
        cash_given_to_customer: loan.cash_given_to_customer.toString(),
        repayment_type: loan.repayment_type,
        start_date: loan.start_date,
        expected_close_date: loan.expected_close_date,
        holiday_days: loan.holiday_days,
        status: loan.status,
        total_collected: loan.total_collected.toString(),
        outstanding_balance: loan.outstanding_balance.toString(),
        default_outstanding: loan.default_outstanding.toString(),
        route_id: loan.route_id,
        ledger_id: loan.ledger_id,
        notes: loan.notes,
        created_by: loan.created_by,
        created_at: loan.created_at,
        updated_at: loan.updated_at
      };
    });
  }

  static async getLoanById(id: string) {
    const loan = await prisma.loanAccount.findUnique({
      where: { id },
      include: {
        customer: true,
        defaults: true,
      }
    });

    if (!loan) throw { status: 404, message: "Loan not found", code: "NOT_FOUND" };

    return {
      id: loan.id,
      loan_account_number: loan.loan_account_number,
      customer_id: loan.customer_id,
      loan_amount: loan.loan_amount.toString(),
      interest_rate: loan.interest_rate.toString(),
      interest_amount: loan.interest_amount.toString(),
      installment_amount: loan.installment_amount.toString(),
      tenure_days: loan.tenure_days,
      cash_given_to_customer: loan.cash_given_to_customer.toString(),
      repayment_type: loan.repayment_type,
      collection_day: loan.collection_day,
      collection_interval: loan.collection_interval,
      start_date: loan.start_date,
      expected_close_date: loan.expected_close_date,
      holiday_days: loan.holiday_days,
      status: loan.status,
      total_collected: loan.total_collected.toString(),
      outstanding_balance: loan.outstanding_balance.toString(),
      default_outstanding: loan.default_outstanding.toString(),
      route_id: loan.route_id,
      collection_order: loan.collection_order,
      ledger_id: loan.ledger_id,
      notes: loan.notes,
      created_by: loan.created_by,
      approved_by: loan.approved_by,
      created_at: loan.created_at,
      updated_at: loan.updated_at,
      customer: loan.customer,
      defaults: loan.defaults.map(d => ({
        id: d.id,
        loan_account_id: d.loan_account_id,
        default_date: d.default_date,
        amount: d.amount.toString(),
        cleared: d.cleared,
        cleared_date: d.cleared_date,
        cleared_amount: d.cleared_amount?.toString() || null,
        created_at: d.created_at
      }))
    };
  }

  static async updateLoan(id: string, updates: any) {
    const loan = await prisma.loanAccount.update({
      where: { id },
      data: {
        repayment_type: updates.repayment_type as RepaymentType,
        collection_day: updates.collection_day,
        collection_interval: updates.collection_interval,
        expected_close_date: updates.expected_close_date ? new Date(updates.expected_close_date) : undefined,
        holiday_days: updates.holiday_days,
        notes: updates.notes,
        route_id: updates.route_id,
        collection_order: updates.collection_order
      }
    });

    return {
      id: loan.id,
      loan_account_number: loan.loan_account_number,
      customer_id: loan.customer_id,
      loan_amount: loan.loan_amount.toString(),
      interest_rate: loan.interest_rate.toString(),
      interest_amount: loan.interest_amount.toString(),
      installment_amount: loan.installment_amount.toString(),
      tenure_days: loan.tenure_days,
      cash_given_to_customer: loan.cash_given_to_customer.toString(),
      repayment_type: loan.repayment_type,
      collection_day: loan.collection_day,
      collection_interval: loan.collection_interval,
      start_date: loan.start_date,
      expected_close_date: loan.expected_close_date,
      holiday_days: loan.holiday_days,
      status: loan.status,
      total_collected: loan.total_collected.toString(),
      outstanding_balance: loan.outstanding_balance.toString(),
      default_outstanding: loan.default_outstanding.toString(),
      route_id: loan.route_id,
      collection_order: loan.collection_order,
      ledger_id: loan.ledger_id,
      notes: loan.notes,
      created_by: loan.created_by,
      approved_by: loan.approved_by,
      created_at: loan.created_at,
      updated_at: loan.updated_at
    };
  }

  static async approveLoan(id: string, approverId: string) {
    const loan = await prisma.loanAccount.update({
      where: { id },
      data: {
        approved_by: approverId
      }
    });
    return {
      ...loan,
      loan_amount: loan.loan_amount.toString(),
      interest_rate: loan.interest_rate.toString(),
      interest_amount: loan.interest_amount.toString(),
      installment_amount: loan.installment_amount.toString(),
      cash_given_to_customer: loan.cash_given_to_customer.toString(),
      total_collected: loan.total_collected.toString(),
      outstanding_balance: loan.outstanding_balance.toString(),
      default_outstanding: loan.default_outstanding.toString(),
    };
  }

  static async closeLoan(id: string) {
    const loan = await prisma.loanAccount.update({
      where: { id },
      data: {
        status: "CLOSED"
      }
    });
    return {
      ...loan,
      loan_amount: loan.loan_amount.toString(),
      interest_rate: loan.interest_rate.toString(),
      interest_amount: loan.interest_amount.toString(),
      installment_amount: loan.installment_amount.toString(),
      cash_given_to_customer: loan.cash_given_to_customer.toString(),
      total_collected: loan.total_collected.toString(),
      outstanding_balance: loan.outstanding_balance.toString(),
      default_outstanding: loan.default_outstanding.toString(),
    };
  }
}
