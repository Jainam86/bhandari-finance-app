import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";

const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";

export class AccountingService {
  /**
   * Part 1: Seeding
   */
  static async seedAccountingMasters() {
    const groupCount = await prisma.accountGroup.count();
    if (groupCount > 0) return;

    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) {
      console.warn("No active financial year found during seeding. Skipping ledger creation.");
    }

    await prisma.$transaction(async (tx) => {
      // 1. Create Groups
      const capital = await tx.accountGroup.create({
        data: { name: "Capital Account", nature: "capital", created_by: SYSTEM_USER_ID }
      });
      const currentAssets = await tx.accountGroup.create({
        data: { name: "Current Assets", nature: "asset", created_by: SYSTEM_USER_ID }
      });
      const cashInHandGrp = await tx.accountGroup.create({
        data: { name: "Cash-in-Hand", nature: "asset", parent_group_id: currentAssets.id, created_by: SYSTEM_USER_ID }
      });
      await tx.accountGroup.create({
        data: { name: "Bank Accounts", nature: "asset", parent_group_id: currentAssets.id, created_by: SYSTEM_USER_ID }
      });
      const loanAccountsGrp = await tx.accountGroup.create({
        data: { name: "Loan Accounts", nature: "asset", parent_group_id: currentAssets.id, created_by: SYSTEM_USER_ID }
      });
      await tx.accountGroup.create({
        data: { name: "Current Liabilities", nature: "liability", created_by: SYSTEM_USER_ID }
      });
      const income = await tx.accountGroup.create({
        data: { name: "Income", nature: "income", created_by: SYSTEM_USER_ID }
      });
      const interestIncomeGrp = await tx.accountGroup.create({
        data: { name: "Interest Income", nature: "income", parent_group_id: income.id, created_by: SYSTEM_USER_ID }
      });
      const penaltyIncomeGrp = await tx.accountGroup.create({
        data: { name: "Penalty Income", nature: "income", parent_group_id: income.id, created_by: SYSTEM_USER_ID }
      });
      const expenses = await tx.accountGroup.create({
        data: { name: "Expenses", nature: "expense", created_by: SYSTEM_USER_ID }
      });
      await tx.accountGroup.create({
        data: { name: "Salary", nature: "expense", parent_group_id: expenses.id, created_by: SYSTEM_USER_ID }
      });

      // 2. Create Ledgers if FY exists
      if (fy) {
        await tx.ledger.create({
          data: {
            name: "Cash-in-Hand",
            code: "CASH_IN_HAND",
            group_id: cashInHandGrp.id,
            opening_balance: 0,
            opening_balance_type: "dr",
            current_balance: 0,
            financial_year_id: fy.id,
            created_by: SYSTEM_USER_ID
          }
        });
        await tx.ledger.create({
          data: {
            name: "Interest Income",
            code: "INTEREST_INCOME",
            group_id: interestIncomeGrp.id,
            opening_balance: 0,
            opening_balance_type: "cr",
            current_balance: 0,
            financial_year_id: fy.id,
            created_by: SYSTEM_USER_ID
          }
        });
        await tx.ledger.create({
          data: {
            name: "Penalty Income",
            code: "PENALTY_INCOME",
            group_id: penaltyIncomeGrp.id,
            opening_balance: 0,
            opening_balance_type: "cr",
            current_balance: 0,
            financial_year_id: fy.id,
            created_by: SYSTEM_USER_ID
          }
        });
      }
    });
    console.log("Accounting masters seeded successfully.");
  }

  /**
   * Part 2: Groups API
   */
  static async listGroups() {
    const groups = await prisma.accountGroup.findMany({
      orderBy: { name: "asc" }
    });

    const groupsWithParents = await Promise.all(
      groups.map(async (g) => {
        let parentName = null;
        if (g.parent_group_id) {
          const parent = groups.find((pg) => pg.id === g.parent_group_id);
          parentName = parent ? parent.name : null;
        }
        return {
          id: g.id,
          name: g.name,
          parent_group_id: g.parent_group_id,
          parent_name: parentName,
          nature: g.nature,
          created_at: g.created_at
        };
      })
    );
    return groupsWithParents;
  }

  static async createGroup(data: { name: string; parent_group_id?: string; nature: string; created_by: string }) {
    return prisma.accountGroup.create({
      data: {
        name: data.name,
        parent_group_id: data.parent_group_id || null,
        nature: data.nature,
        created_by: data.created_by
      }
    });
  }

  static async updateGroup(id: string, data: { name?: string; parent_group_id?: string }) {
    return prisma.accountGroup.update({
      where: { id },
      data: {
        name: data.name,
        parent_group_id: data.parent_group_id
      }
    });
  }

  static async deleteGroup(id: string) {
    const ledgers = await prisma.ledger.count({ where: { group_id: id } });
    if (ledgers > 0) throw { status: 400, message: "Cannot delete group with ledgers", code: "HAS_LEDGERS" };
    const children = await prisma.accountGroup.count({ where: { parent_group_id: id } });
    if (children > 0) throw { status: 400, message: "Cannot delete group with subgroups", code: "HAS_CHILDREN" };
    return prisma.accountGroup.delete({ where: { id } });
  }

  /**
   * Part 3: Ledgers API
   */
  static async listLedgers() {
    const ledgers = await prisma.ledger.findMany({
      orderBy: { name: "asc" }
    });
    const groups = await prisma.accountGroup.findMany();
    return ledgers.map((l) => {
      const group = groups.find((g) => g.id === l.group_id);
      return {
        id: l.id,
        name: l.name,
        code: l.code,
        group_id: l.group_id,
        group_name: group ? group.name : "Unknown",
        opening_balance: l.opening_balance.toString(),
        opening_balance_type: l.opening_balance_type,
        current_balance: l.current_balance.toString(),
        financial_year_id: l.financial_year_id,
        created_at: l.created_at
      };
    });
  }

  static async createLedger(data: {
    name: string;
    group_id: string;
    opening_balance: string | number;
    opening_balance_type: string;
    created_by: string;
  }) {
    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) throw { status: 400, message: "No active financial year found", code: "NO_ACTIVE_FY" };
    const code = data.name.toUpperCase().replace(/\s+/g, "_");
    return prisma.ledger.create({
      data: {
        name: data.name,
        code,
        group_id: data.group_id,
        opening_balance: data.opening_balance,
        opening_balance_type: data.opening_balance_type,
        current_balance: data.opening_balance,
        financial_year_id: fy.id,
        created_by: data.created_by
      }
    });
  }

  static async updateLedger(id: string, data: { name?: string; group_id?: string }) {
    return prisma.ledger.update({
      where: { id },
      data: {
        name: data.name,
        group_id: data.group_id
      }
    });
  }

  static async deleteLedger(id: string) {
    const lines = await prisma.voucherLine.count({ where: { ledger_id: id } });
    if (lines > 0) throw { status: 400, message: "Cannot delete ledger with posted transactions", code: "HAS_TRANSACTIONS" };
    return prisma.ledger.delete({ where: { id } });
  }

  static async getLedgerTransactions(id: string, fromDate?: string, toDate?: string) {
    const ledger = await prisma.ledger.findUnique({ where: { id } });
    if (!ledger) throw { status: 404, message: "Ledger not found", code: "NOT_FOUND" };

    const lines = await prisma.voucherLine.findMany({
      where: { ledger_id: id, voucher: { status: "POSTED" } },
      include: { voucher: true },
      orderBy: [
        { voucher: { voucher_date: "asc" } },
        { sort_order: "asc" }
      ]
    });

    let runningBalance = new Decimal(ledger.opening_balance.toString());
    const group = await prisma.accountGroup.findUnique({ where: { id: ledger.group_id } });
    const isAssetOrExpense = ["asset", "expense"].includes(group?.nature || "");

    const result = lines.map((line) => {
      const amount = new Decimal(line.amount.toString());
      if (line.dr_cr === "dr") {
        if (isAssetOrExpense) runningBalance = runningBalance.plus(amount);
        else runningBalance = runningBalance.minus(amount);
      } else {
        if (isAssetOrExpense) runningBalance = runningBalance.minus(amount);
        else runningBalance = runningBalance.plus(amount);
      }
      return {
        date: line.voucher.voucher_date,
        voucher_number: line.voucher.voucher_number,
        voucher_type: line.voucher.voucher_type,
        narration: line.voucher.narration,
        dr_amount: line.dr_cr === "dr" ? line.amount.toString() : null,
        cr_amount: line.dr_cr === "cr" ? line.amount.toString() : null,
        running_balance: runningBalance.toFixed(2)
      };
    });

    if (fromDate || toDate) {
      const from = fromDate ? new Date(fromDate) : new Date(0);
      const to = toDate ? new Date(toDate) : new Date();
      return result.filter((r) => r.date >= from && r.date <= to);
    }
    return result;
  }

  /**
   * Part 4: Manual Vouchers API
   */
  static async createVoucher(data: {
    voucher_type: string;
    voucher_date: string | Date;
    narration?: string;
    lines: { ledger_id: string; dr_cr: string; amount: string | number; narration?: string }[];
    created_by: string;
  }) {
    if (data.lines.length < 2) throw { status: 400, message: "Voucher must have at least 2 lines", code: "MIN_LINES" };

    let drSum = new Decimal(0);
    let crSum = new Decimal(0);
    for (const line of data.lines) {
      const amt = new Decimal(line.amount.toString());
      if (line.dr_cr === "dr") drSum = drSum.plus(amt);
      else crSum = crSum.plus(amt);
    }

    if (!drSum.equals(crSum)) {
      throw { status: 400, message: `Debit (${drSum.toFixed(2)}) != Credit (${crSum.toFixed(2)})`, code: "UNBALANCED" };
    }

    const fy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    if (!fy) throw { status: 400, message: "No active financial year found", code: "NO_ACTIVE_FY" };

    const fyShort = fy.year_label.replace("-", "").slice(2);
    const prefix = data.voucher_type === "RECEIPT" ? "RV" : data.voucher_type === "PAYMENT" ? "PV" : data.voucher_type === "JOURNAL" ? "JV" : "CV";

    return prisma.$transaction(async (tx) => {
      const count = await tx.voucher.count({ where: { financial_year_id: fy.id, voucher_type: data.voucher_type as any } });
      const voucherNumber = `${prefix}-${fyShort}-${String(count + 1).padStart(3, "0")}`;

      const voucher = await tx.voucher.create({
        data: {
          voucher_number: voucherNumber,
          voucher_type: data.voucher_type as any,
          voucher_date: new Date(data.voucher_date),
          financial_year_id: fy.id,
          narration: data.narration,
          total_amount: drSum,
          status: "PENDING",
          created_by: data.created_by,
          source_module: "manual"
        }
      });

      for (let i = 0; i < data.lines.length; i++) {
        const line = data.lines[i];
        if (!line) continue;
        await tx.voucherLine.create({
          data: {
            voucher_id: voucher.id,
            ledger_id: line.ledger_id,
            dr_cr: line.dr_cr,
            amount: line.amount,
            narration: line.narration,
            sort_order: i + 1
          }
        });
      }

      await tx.voucherAudit.create({ data: { voucher_id: voucher.id, action: "created", changed_by: data.created_by } });
      return voucher;
    });
  }

  static async listVouchers(filters: { voucher_type?: any; status?: any; from_date?: string; to_date?: string; page: number; limit: number }) {
    const where: any = {};
    if (filters.voucher_type) where.voucher_type = filters.voucher_type;
    if (filters.status) where.status = filters.status;
    if (filters.from_date || filters.to_date) {
      where.voucher_date = {};
      if (filters.from_date) where.voucher_date.gte = new Date(filters.from_date);
      if (filters.to_date) where.voucher_date.lte = new Date(filters.to_date);
    }

    const total = await prisma.voucher.count({ where });
    const vouchers = await prisma.voucher.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit
    });

    return {
      total,
      page: filters.page,
      limit: filters.limit,
      vouchers: vouchers.map(v => ({
        id: v.id,
        voucher_number: v.voucher_number,
        voucher_type: v.voucher_type,
        voucher_date: v.voucher_date,
        narration: v.narration,
        status: v.status,
        total_amount: v.total_amount.toString(),
        created_at: v.created_at
      }))
    };
  }

  static async getVoucher(id: string) {
    const voucher = await prisma.voucher.findUnique({
      where: { id },
      include: { lines: { include: { ledger: { select: { name: true } } }, orderBy: { sort_order: "asc" } } }
    });
    if (!voucher) throw { status: 404, message: "Voucher not found", code: "NOT_FOUND" };

    return {
      id: voucher.id,
      voucher_number: voucher.voucher_number,
      voucher_type: voucher.voucher_type,
      voucher_date: voucher.voucher_date,
      narration: voucher.narration,
      status: voucher.status,
      total_amount: voucher.total_amount.toString(),
      lines: voucher.lines.map(l => ({
        id: l.id,
        ledger_id: l.ledger_id,
        ledger_name: l.ledger.name,
        dr_cr: l.dr_cr,
        amount: l.amount.toString(),
        narration: l.narration,
        sort_order: l.sort_order
      }))
    };
  }

  static async updateVoucher(id: string, data: { narration?: string; lines: any[]; changed_by: string }) {
    let drSum = new Decimal(0);
    let crSum = new Decimal(0);
    for (const line of data.lines) {
      const amt = new Decimal(line.amount.toString());
      if (line.dr_cr === "dr") drSum = drSum.plus(amt);
      else crSum = crSum.plus(amt);
    }
    if (!drSum.equals(crSum)) throw { status: 400, message: "Unbalanced", code: "UNBALANCED" };

    return prisma.$transaction(async (tx) => {
      const voucher = await tx.voucher.findUnique({ where: { id } });
      if (!voucher) throw { status: 404, message: "Voucher not found", code: "NOT_FOUND" };
      if (voucher.status !== "PENDING") throw { status: 400, message: "Only PENDING vouchers can be edited", code: "INVALID_STATUS" };

      await tx.voucherLine.deleteMany({ where: { voucher_id: id } });
      for (let i = 0; i < data.lines.length; i++) {
        const l = data.lines[i];
        await tx.voucherLine.create({
          data: {
            voucher_id: id,
            ledger_id: l.ledger_id,
            dr_cr: l.dr_cr,
            amount: l.amount,
            narration: l.narration,
            sort_order: i + 1
          }
        });
      }
      const updated = await tx.voucher.update({ where: { id }, data: { narration: data.narration, total_amount: drSum } });
      await tx.voucherAudit.create({ data: { voucher_id: id, action: "edited", changed_by: data.changed_by } });
      return updated;
    });
  }

  static async postVoucher(id: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      const voucher = await tx.voucher.findUnique({
        where: { id },
        include: { lines: true }
      });
      if (!voucher) throw { status: 404, message: "Voucher not found", code: "NOT_FOUND" };
      if (voucher.status !== "PENDING") throw { status: 400, message: "Only PENDING vouchers can be posted", code: "INVALID_STATUS" };

      for (const line of voucher.lines) {
        const ledger = await tx.ledger.findUnique({ where: { id: line.ledger_id } });
        if (!ledger) throw new Error("Ledger not found");
        const group = await tx.accountGroup.findUnique({ where: { id: ledger.group_id } });
        const isAssetOrExpense = ["asset", "expense"].includes(group?.nature || "");
        let newBalance = new Decimal(ledger.current_balance.toString());
        const amount = new Decimal(line.amount.toString());

        if (line.dr_cr === "dr") {
          if (isAssetOrExpense) newBalance = newBalance.plus(amount);
          else newBalance = newBalance.minus(amount);
        } else {
          if (isAssetOrExpense) newBalance = newBalance.minus(amount);
          else newBalance = newBalance.plus(amount);
        }

        await tx.ledger.update({ where: { id: ledger.id }, data: { current_balance: newBalance } });
      }

      await tx.voucher.update({
        where: { id },
        data: { status: "POSTED", posted_by: userId, posted_at: new Date() }
      });
      await tx.voucherAudit.create({ data: { voucher_id: id, action: "posted", changed_by: userId } });
      return { success: true };
    });
  }

  static async deleteVoucher(id: string, userId: string) {
    const voucher = await prisma.voucher.findUnique({ where: { id } });
    if (!voucher) throw { status: 404, message: "Voucher not found", code: "NOT_FOUND" };
    if (voucher.status !== "PENDING") throw { status: 400, message: "Only PENDING vouchers can be deleted", code: "INVALID_STATUS" };

    return prisma.voucher.update({
      where: { id },
      data: { status: "DELETED", deleted_by: userId, deleted_at: new Date() }
    });
  }

  /**
   * Part 5: Reports
   */
  static async getDaybook(fromDate: string, toDate: string) {
    const vouchers = await prisma.voucher.findMany({
      where: {
        status: "POSTED",
        voucher_date: { gte: new Date(fromDate), lte: new Date(toDate) }
      },
      include: {
        lines: { include: { ledger: { select: { name: true } } }, orderBy: { sort_order: "asc" } }
      },
      orderBy: { voucher_date: "asc" }
    });

    return vouchers.map(v => ({
      date: v.voucher_date,
      voucher_number: v.voucher_number,
      voucher_type: v.voucher_type,
      narration: v.narration,
      lines: v.lines.map(l => ({
        ledger_name: l.ledger.name,
        dr_amount: l.dr_cr === "dr" ? l.amount.toString() : null,
        cr_amount: l.dr_cr === "cr" ? l.amount.toString() : null
      }))
    }));
  }

  static async getCashbook(fromDate: string, toDate: string) {
    const ledger = await prisma.ledger.findFirst({ where: { code: "CASH_IN_HAND" } });
    if (!ledger) throw { status: 404, message: "Cash-in-Hand ledger not found" };
    return this.getLedgerTransactions(ledger.id, fromDate, toDate);
  }

  static async getTrialBalance(fyId?: string) {
    const activeFy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    const targetFyId = fyId || activeFy?.id;
    if (!targetFyId) throw { status: 400, message: "No target financial year found" };

    const ledgers = await prisma.ledger.findMany({
      where: { financial_year_id: targetFyId },
      orderBy: { name: "asc" }
    });

    const groups = await prisma.accountGroup.findMany();
    const result: any = { asset: [], liability: [], income: [], expense: [], capital: [] };
    let totalDr = new Decimal(0);
    let totalCr = new Decimal(0);

    for (const l of ledgers) {
      const grp = groups.find(g => g.id === l.group_id);
      const nature = grp?.nature as keyof typeof result || "asset";
      const balance = new Decimal(l.current_balance.toString());
      const type = (["asset", "expense"].includes(nature as string)) 
        ? (balance.gte(0) ? "dr" : "cr") 
        : (balance.gte(0) ? "cr" : "dr");

      const absBalance = balance.abs();
      if (type === "dr") totalDr = totalDr.plus(absBalance);
      else totalCr = totalCr.plus(absBalance);

      result[nature].push({
        name: l.name,
        balance: absBalance.toString(),
        type
      });
    }

    return {
      groups: result,
      total_dr: totalDr.toFixed(2),
      total_cr: totalCr.toFixed(2)
    };
  }

  static async getPLReport() {
    const groups = await prisma.accountGroup.findMany({ where: { nature: { in: ["income", "expense"] } } });
    const groupIds = groups.map(g => g.id);
    const activeFy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    const ledgers = await prisma.ledger.findMany({
      where: {
        group_id: { in: groupIds },
        financial_year_id: activeFy?.id
      }
    });

    const incomeAccounts = [];
    const expenseAccounts = [];
    let totalIncome = new Decimal(0);
    let totalExpenses = new Decimal(0);

    for (const l of ledgers) {
      const grp = groups.find(g => g.id === l.group_id);
      const balance = new Decimal(l.current_balance.toString());
      if (grp?.nature === "income") {
        totalIncome = totalIncome.plus(balance);
        incomeAccounts.push({ name: l.name, balance: balance.toString() });
      } else {
        totalExpenses = totalExpenses.plus(balance);
        expenseAccounts.push({ name: l.name, balance: balance.toString() });
      }
    }

    return {
      income_accounts: incomeAccounts,
      expense_accounts: expenseAccounts,
      total_income: totalIncome.toFixed(2),
      total_expenses: totalExpenses.toFixed(2),
      net_profit_or_loss: totalIncome.minus(totalExpenses).toFixed(2)
    };
  }

  static async getBalanceSheet() {
    const groups = await prisma.accountGroup.findMany({ where: { nature: { in: ["asset", "liability", "capital"] } } });
    const groupIds = groups.map(g => g.id);
    const activeFy = await prisma.financialYear.findFirst({ where: { status: "active" } });
    const ledgers = await prisma.ledger.findMany({
      where: {
        group_id: { in: groupIds },
        financial_year_id: activeFy?.id
      }
    });

    const assets = [];
    const liabilities = [];
    const capital = [];
    let totalAssets = new Decimal(0);
    let totalLiabilitiesAndCapital = new Decimal(0);

    // Need P&L to balance
    const pl = await this.getPLReport();
    const netProfit = new Decimal(pl.net_profit_or_loss);

    for (const l of ledgers) {
      const grp = groups.find(g => g.id === l.group_id);
      const balance = new Decimal(l.current_balance.toString());
      if (grp?.nature === "asset") {
        totalAssets = totalAssets.plus(balance);
        assets.push({ name: l.name, balance: balance.toString() });
      } else if (grp?.nature === "liability") {
        totalLiabilitiesAndCapital = totalLiabilitiesAndCapital.plus(balance);
        liabilities.push({ name: l.name, balance: balance.toString() });
      } else if (grp?.nature === "capital") {
        totalLiabilitiesAndCapital = totalLiabilitiesAndCapital.plus(balance);
        capital.push({ name: l.name, balance: balance.toString() });
      }
    }

    // Add Net Profit to Liabilities/Capital side
    totalLiabilitiesAndCapital = totalLiabilitiesAndCapital.plus(netProfit);
    const plLabel = netProfit.gte(0) ? "Profit & Loss A/c (Net Profit)" : "Profit & Loss A/c (Net Loss)";
    capital.push({ name: plLabel, balance: netProfit.abs().toString() });

    return {
      assets,
      liabilities,
      capital,
      total_assets: totalAssets.toFixed(2),
      total_liabilities_and_capital: totalLiabilitiesAndCapital.toFixed(2)
    };
  }
}
