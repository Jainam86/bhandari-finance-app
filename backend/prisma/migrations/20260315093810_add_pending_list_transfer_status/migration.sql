-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'BACKEND', 'CASHIER', 'ACCOUNTANT', 'MARKETING', 'ROUTE_MANAGER', 'COLLECTION_GUY', 'PENDING_GUY');

-- CreateEnum
CREATE TYPE "EmpStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'TERMINATED');

-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'DEFAULTER', 'CLOSED', 'BLACKLISTED');

-- CreateEnum
CREATE TYPE "RepaymentType" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "LoanStatus" AS ENUM ('ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('COLLECTION', 'PENDING');

-- CreateEnum
CREATE TYPE "SessionTime" AS ENUM ('MORNING', 'EVENING');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('PENDING', 'ACTIVE', 'COMPLETED', 'FORCE_ENDED');

-- CreateEnum
CREATE TYPE "EntryStatus" AS ENUM ('PENDING', 'VERIFIED', 'POSTED');

-- CreateEnum
CREATE TYPE "VoucherType" AS ENUM ('RECEIPT', 'PAYMENT', 'JOURNAL', 'CONTRA', 'OPENING_BALANCE');

-- CreateEnum
CREATE TYPE "VoucherStatus" AS ENUM ('PENDING', 'POSTED', 'DELETED');

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "emp_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "dob" TIMESTAMP(3),
    "role" "Role" NOT NULL,
    "status" "EmpStatus" NOT NULL DEFAULT 'ACTIVE',
    "phone_numbers" JSONB NOT NULL,
    "house_address" TEXT,
    "shop_address" TEXT,
    "house_location" TEXT,
    "shop_location" TEXT,
    "joining_date" TIMESTAMP(3) NOT NULL,
    "religion" TEXT,
    "notes" TEXT,
    "password_hash" TEXT NOT NULL,
    "last_login" TIMESTAMP(3),
    "route_id" TEXT,
    "created_by" UUID,
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeRoleHistory" (
    "id" TEXT NOT NULL,
    "employee_id" UUID NOT NULL,
    "previous_role" "Role" NOT NULL,
    "new_role" "Role" NOT NULL,
    "changed_by" UUID NOT NULL,
    "notes" TEXT,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeRoleHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeDocument" (
    "id" TEXT NOT NULL,
    "employee_id" UUID NOT NULL,
    "doc_type" TEXT NOT NULL,
    "cloudinary_url" TEXT NOT NULL,
    "cloudinary_id" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "dob" TIMESTAMP(3),
    "occupation" TEXT,
    "business_type" TEXT,
    "religion" TEXT,
    "area" TEXT,
    "zone" TEXT,
    "route_id" UUID,
    "opening_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "referral_type" TEXT,
    "referral_id" UUID,
    "referral_name" TEXT,
    "marketing_employee_id" UUID,
    "document_collector_id" UUID,
    "form_filled_by_id" UUID,
    "notes" TEXT,
    "phone_numbers" JSONB NOT NULL,
    "house_address" TEXT,
    "shop_address" TEXT,
    "house_location" TEXT,
    "shop_location" TEXT,
    "tally_reference_id" TEXT,
    "blacklist_override_by" UUID,
    "blacklist_override_at" TIMESTAMP(3),
    "created_by" UUID NOT NULL,
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerDocument" (
    "id" TEXT NOT NULL,
    "customer_id" UUID NOT NULL,
    "doc_type" TEXT NOT NULL,
    "cloudinary_url" TEXT NOT NULL,
    "cloudinary_id" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanAccount" (
    "id" TEXT NOT NULL,
    "loan_account_number" TEXT NOT NULL,
    "customer_id" UUID NOT NULL,
    "loan_amount" DECIMAL(14,2) NOT NULL,
    "interest_rate" DECIMAL(5,2) NOT NULL,
    "interest_amount" DECIMAL(14,2) NOT NULL,
    "installment_amount" DECIMAL(14,2) NOT NULL,
    "tenure_days" INTEGER NOT NULL,
    "cash_given_to_customer" DECIMAL(14,2) NOT NULL,
    "repayment_type" "RepaymentType" NOT NULL,
    "collection_day" TEXT,
    "collection_interval" INTEGER,
    "start_date" TIMESTAMP(3) NOT NULL,
    "expected_close_date" TIMESTAMP(3),
    "holiday_days" INTEGER NOT NULL DEFAULT 0,
    "status" "LoanStatus" NOT NULL DEFAULT 'ACTIVE',
    "total_collected" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "outstanding_balance" DECIMAL(14,2) NOT NULL,
    "default_outstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "route_id" UUID,
    "collection_order" INTEGER,
    "ledger_id" UUID,
    "notes" TEXT,
    "tally_reference_id" TEXT,
    "created_by" UUID NOT NULL,
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanDefault" (
    "id" TEXT NOT NULL,
    "loan_account_id" UUID NOT NULL,
    "default_date" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "cleared" BOOLEAN NOT NULL DEFAULT false,
    "cleared_date" TIMESTAMP(3),
    "cleared_amount" DECIMAL(14,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanDefault_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanHoliday" (
    "id" TEXT NOT NULL,
    "loan_account_id" UUID NOT NULL,
    "holiday_date" TIMESTAMP(3) NOT NULL,
    "added_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Route" (
    "id" TEXT NOT NULL,
    "route_name" TEXT NOT NULL,
    "route_code" TEXT NOT NULL,
    "manager_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Route_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionSession" (
    "id" TEXT NOT NULL,
    "route_id" UUID NOT NULL,
    "session_type" "SessionType" NOT NULL,
    "session_time" "SessionTime" NOT NULL,
    "assigned_employee_id" UUID NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'PENDING',
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "total_collected" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "penalty_collected" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "assigned_by" UUID NOT NULL,
    "force_ended_by" UUID,
    "session_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionEntry" (
    "id" TEXT NOT NULL,
    "session_id" UUID NOT NULL,
    "loan_account_id" UUID NOT NULL,
    "entry_type" TEXT NOT NULL,
    "amount_collected" DECIMAL(14,2) NOT NULL,
    "refused_to_pay" BOOLEAN NOT NULL DEFAULT false,
    "status" "EntryStatus" NOT NULL DEFAULT 'PENDING',
    "transferred_to_session_id" UUID,
    "penalty_amount" DECIMAL(14,2),
    "penalty_set_by" UUID,
    "employee_lat" DECIMAL(10,8),
    "employee_lng" DECIMAL(11,8),
    "customer_lat" DECIMAL(10,8),
    "customer_lng" DECIMAL(11,8),
    "gps_distance_metres" DECIMAL(10,2),
    "gps_flagged" BOOLEAN NOT NULL DEFAULT false,
    "verified_by" UUID,
    "verified_at" TIMESTAMP(3),
    "posted_by" UUID,
    "posted_at" TIMESTAMP(3),
    "collection_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingCollectionList" (
    "id" TEXT NOT NULL,
    "session_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "loan_account_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "transferred_to_session_id" UUID,
    "added_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingCollectionList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GpsLive" (
    "employee_id" UUID NOT NULL,
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "accuracy" DECIMAL(6,2),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GpsLive_pkey" PRIMARY KEY ("employee_id")
);

-- CreateTable
CREATE TABLE "GpsHistory" (
    "id" TEXT NOT NULL,
    "employee_id" UUID NOT NULL,
    "latitude" DECIMAL(10,8) NOT NULL,
    "longitude" DECIMAL(11,8) NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GpsHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialYear" (
    "id" TEXT NOT NULL,
    "year_label" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "closed_by" UUID,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "FinancialYear_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parent_group_id" UUID,
    "nature" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ledger" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "group_id" UUID NOT NULL,
    "opening_balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "opening_balance_type" TEXT NOT NULL DEFAULT 'cr',
    "current_balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "financial_year_id" UUID NOT NULL,
    "linked_entity_type" TEXT,
    "linked_entity_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Voucher" (
    "id" TEXT NOT NULL,
    "voucher_number" TEXT NOT NULL,
    "voucher_type" "VoucherType" NOT NULL,
    "voucher_date" TIMESTAMP(3) NOT NULL,
    "financial_year_id" UUID NOT NULL,
    "narration" TEXT,
    "status" "VoucherStatus" NOT NULL DEFAULT 'PENDING',
    "total_amount" DECIMAL(14,2) NOT NULL,
    "is_backdated" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "posted_by" UUID,
    "posted_at" TIMESTAMP(3),
    "deleted_by" UUID,
    "deleted_at" TIMESTAMP(3),
    "source_module" TEXT,
    "source_id" UUID,

    CONSTRAINT "Voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherLine" (
    "id" TEXT NOT NULL,
    "voucher_id" UUID NOT NULL,
    "ledger_id" UUID NOT NULL,
    "dr_cr" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "narration" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VoucherLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherAudit" (
    "id" TEXT NOT NULL,
    "voucher_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "changed_by" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "previous_data" JSONB,
    "new_data" JSONB,

    CONSTRAINT "VoucherAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone_numbers" JSONB NOT NULL,
    "shop_name" TEXT NOT NULL,
    "shop_address" TEXT NOT NULL,
    "business_type" TEXT NOT NULL,
    "loan_amount_interested" DECIMAL(14,2),
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'normal',
    "added_by" UUID NOT NULL,
    "converted_to_customer_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "recipient_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "related_entity_type" TEXT,
    "related_entity_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SuspiciousActivityLog" (
    "id" TEXT NOT NULL,
    "employee_id" UUID NOT NULL,
    "collection_entry_id" UUID NOT NULL,
    "loan_account_id" UUID NOT NULL,
    "employee_lat" DECIMAL(10,8) NOT NULL,
    "employee_lng" DECIMAL(11,8) NOT NULL,
    "customer_lat" DECIMAL(10,8) NOT NULL,
    "customer_lng" DECIMAL(11,8) NOT NULL,
    "distance_metres" DECIMAL(10,2) NOT NULL,
    "flagged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed" BOOLEAN NOT NULL DEFAULT false,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "SuspiciousActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashVerification" (
    "id" TEXT NOT NULL,
    "verification_date" TIMESTAMP(3) NOT NULL,
    "physical_cash" DECIMAL(14,2) NOT NULL,
    "book_balance" DECIMAL(14,2) NOT NULL,
    "difference" DECIMAL(14,2) NOT NULL,
    "entered_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Employee_emp_id_key" ON "Employee"("emp_id");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_customer_id_key" ON "Customer"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "LoanAccount_loan_account_number_key" ON "LoanAccount"("loan_account_number");

-- CreateIndex
CREATE UNIQUE INDEX "Route_route_code_key" ON "Route"("route_code");

-- CreateIndex
CREATE INDEX "GpsHistory_employee_id_recorded_at_idx" ON "GpsHistory"("employee_id", "recorded_at");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialYear_year_label_key" ON "FinancialYear"("year_label");

-- CreateIndex
CREATE UNIQUE INDEX "Ledger_code_key" ON "Ledger"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Voucher_voucher_number_key" ON "Voucher"("voucher_number");

-- CreateIndex
CREATE INDEX "Voucher_voucher_date_idx" ON "Voucher"("voucher_date");

-- CreateIndex
CREATE INDEX "Voucher_financial_year_id_idx" ON "Voucher"("financial_year_id");

-- CreateIndex
CREATE INDEX "Voucher_status_idx" ON "Voucher"("status");

-- CreateIndex
CREATE INDEX "VoucherLine_ledger_id_idx" ON "VoucherLine"("ledger_id");

-- CreateIndex
CREATE INDEX "VoucherLine_voucher_id_idx" ON "VoucherLine"("voucher_id");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_lead_id_key" ON "Lead"("lead_id");

-- CreateIndex
CREATE INDEX "Notification_recipient_id_read_idx" ON "Notification"("recipient_id", "read");

-- AddForeignKey
ALTER TABLE "EmployeeRoleHistory" ADD CONSTRAINT "EmployeeRoleHistory_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerDocument" ADD CONSTRAINT "CustomerDocument_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanAccount" ADD CONSTRAINT "LoanAccount_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanDefault" ADD CONSTRAINT "LoanDefault_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "LoanAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanHoliday" ADD CONSTRAINT "LoanHoliday_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "LoanAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionEntry" ADD CONSTRAINT "CollectionEntry_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "CollectionSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionEntry" ADD CONSTRAINT "CollectionEntry_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "LoanAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingCollectionList" ADD CONSTRAINT "PendingCollectionList_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "CollectionSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GpsLive" ADD CONSTRAINT "GpsLive_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherLine" ADD CONSTRAINT "VoucherLine_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "Voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherLine" ADD CONSTRAINT "VoucherLine_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "Ledger"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherAudit" ADD CONSTRAINT "VoucherAudit_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "Voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
