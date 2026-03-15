import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting seed...");

  // 1. Create ADMIN user
  const adminId = "00000000-0000-0000-0000-000000000001";
  const passwordHash = await bcrypt.hash("admin123", 10);
  
  const admin = await prisma.employee.upsert({
    where: { emp_id: "ADMIN001" },
    update: {},
    create: {
      id: adminId,
      emp_id: "ADMIN001",
      full_name: "System Admin",
      role: "ADMIN",
      status: "ACTIVE",
      password_hash: passwordHash,
      phone_numbers: ["9999999999"],
      joining_date: new Date(),
    },
  });
  console.log("Admin user created:", admin.emp_id);

  // 2. Create Active Financial Year
  const fy = await prisma.financialYear.upsert({
    where: { year_label: "2025-26" },
    update: {},
    create: {
      year_label: "2025-26",
      start_date: new Date("2025-04-01"),
      end_date: new Date("2026-03-31"),
      status: "active",
    },
  });
  console.log("Financial Year created:", fy.year_label);

  // 3. Create Core Account Groups (Needed for Ledgers)
  const cashGroup = await prisma.accountGroup.upsert({
    where: { id: "00000000-0000-4000-a000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-4000-a000-000000000001",
      name: "Cash-in-Hand",
      nature: "asset",
      created_by: adminId,
    },
  });

  const incomeGroup = await prisma.accountGroup.upsert({
    where: { id: "00000000-0000-4000-a000-000000000002" },
    update: {},
    create: {
      id: "00000000-0000-4000-a000-000000000002",
      name: "Direct Income",
      nature: "income",
      created_by: adminId,
    },
  });

  // 4. Create Core Ledgers
  await prisma.ledger.upsert({
    where: { code: "CASH_IN_HAND" },
    update: {},
    create: {
      name: "Cash-in-Hand",
      code: "CASH_IN_HAND",
      group_id: cashGroup.id,
      financial_year_id: fy.id,
      opening_balance: 0,
      current_balance: 1000000, // Starting with 1M cash for demo
      created_by: adminId,
    },
  });

  await prisma.ledger.upsert({
    where: { code: "INTEREST_INCOME" },
    update: {},
    create: {
      name: "Interest Income",
      code: "INTEREST_INCOME",
      group_id: incomeGroup.id,
      financial_year_id: fy.id,
      opening_balance: 0,
      current_balance: 0,
      created_by: adminId,
    },
  });

  console.log("Seeding completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
