import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { CustomerService } from "./customer.service";
import { z } from "zod";
import { createLeadSchema, updateLeadSchema, convertLeadSchema } from "../routes/marketing.routes";

type CreateLeadInput = z.infer<typeof createLeadSchema>;
type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
type ConvertLeadInput = z.infer<typeof convertLeadSchema>;

interface LeadWithEmployee {
  id: string;
  lead_id: string;
  full_name: string;
  phone_numbers: any; // Stored as Json in prisma
  shop_name: string;
  shop_address: string;
  business_type: string;
  loan_amount_interested: Decimal | null;
  notes: string | null;
  status: string;
  added_by: string;
  created_at: Date;
  updated_at: Date;
  added_by_employee: {
    full_name: string;
    emp_id: string;
  };
}

interface CustomerForCommission {
  id: string;
  customer_id: string;
  full_name: string;
  created_at: Date;
  marketing_employee_id: string | null;
  marketing_employee?: {
    full_name: string;
    emp_id: string;
  } | null;
  loan_accounts: {
    loan_amount: Decimal;
  }[];
}

    interface CommissionGroup {
  employee_id: string;
  emp_id?: string;
  full_name?: string;
  total_conversions: number;
  customers: {
    customer_id: string;
    full_name: string;
    created_at: Date;
    loan_amount: string;
  }[];
}

export class MarketingService {
  static async listLeads(filters: { status?: string; page: number; limit: number }, requestedBy: string, requestedRole: string) {
    const skip = (filters.page - 1) * filters.limit;

    const where: any = {};
    if (requestedRole === "MARKETING") {
      where.added_by = requestedBy;
    }

    if (filters.status) {
      where.status = filters.status;
    } else {
      where.status = "normal";
    }

    const [total, leads] = (await prisma.$transaction([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        skip,
        take: filters.limit,
        orderBy: { created_at: "desc" },
        include: {
          added_by_employee: {
            select: { full_name: true, emp_id: true }
          }
        }
      })
    ])) as unknown as [number, LeadWithEmployee[]];

    return { total, page: filters.page, limit: filters.limit, leads };
  }

  static async createLead(data: CreateLeadInput, addedBy: string) {
    return prisma.$transaction(async (tx) => {
      const count = await tx.lead.count();
      const lead_id = "LD" + String(count + 1).padStart(3, "0");
      
      const loan_amount_interested = data.loan_amount_interested !== undefined && data.loan_amount_interested !== null 
        ? new Decimal(data.loan_amount_interested.toString()) 
        : null;

      return tx.lead.create({
        data: {
          lead_id,
          full_name: data.full_name,
          phone_numbers: data.phone_numbers,
          shop_name: data.shop_name,
          shop_address: data.shop_address,
          business_type: data.business_type,
          loan_amount_interested,
          notes: data.notes ?? null,
          status: "normal",
          added_by: addedBy
        }
      });
    });
  }

  static async getLead(id: string) {
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        added_by_employee: {
          select: { full_name: true, emp_id: true }
        }
      }
    }) as unknown as LeadWithEmployee | null;

    if (!lead) {
      throw { status: 404, message: "Lead not found", code: "NOT_FOUND" };
    }

    return lead;
  }

  static async updateLead(id: string, data: UpdateLeadInput, requestedBy: string, requestedRole: string) {
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw { status: 404, message: "Lead not found", code: "NOT_FOUND" };
    }

    if (requestedRole === "MARKETING" && lead.added_by !== requestedBy) {
      throw { status: 403, message: "You can only edit your own leads", code: "FORBIDDEN" };
    }

    const updateData: any = {};
    if (data.full_name !== undefined) updateData.full_name = data.full_name;
    if (data.phone_numbers !== undefined) updateData.phone_numbers = data.phone_numbers;
    if (data.shop_name !== undefined) updateData.shop_name = data.shop_name;
    if (data.shop_address !== undefined) updateData.shop_address = data.shop_address;
    if (data.business_type !== undefined) updateData.business_type = data.business_type;
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.loan_amount_interested !== undefined) {
      updateData.loan_amount_interested = data.loan_amount_interested !== null ? new Decimal(data.loan_amount_interested.toString()) : null;
    }

    return prisma.lead.update({
      where: { id },
      data: updateData
    });
  }

  static async convertLeadToCustomer(leadId: string, customerData: ConvertLeadInput, requestedBy: string) {
    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      throw { status: 404, message: "Lead not found", code: "NOT_FOUND" };
    }

    if (lead.status !== "normal") {
      throw { status: 400, message: "Only normal leads can be converted", code: "INVALID_STATUS" };
    }

    return prisma.$transaction(async (tx) => {
      const customerPayload = {
        full_name: customerData.full_name,
        phone_numbers: customerData.phone_numbers,
        shop_name: customerData.shop_name ?? null,
        shop_address: customerData.shop_address ?? null,
        business_type: customerData.business_type,
        occupation: customerData.occupation,
        religion: customerData.religion,
        area: customerData.area,
        zone: customerData.zone,
        route_id: customerData.route_id,
        house_address: customerData.house_address,
        document_collector_id: customerData.document_collector_id,
        form_filled_by_id: customerData.form_filled_by_id,
        notes: customerData.notes ?? null,
        marketing_employee_id: lead.added_by,
        referral_type: "employee",
        referral_id: lead.added_by,
      };

      const customer = await CustomerService.createCustomer(customerPayload, requestedBy, tx);

      const updatedLead = await tx.lead.update({
        where: { id: leadId },
        data: { status: "converted", converted_to_customer_id: customer.id }
      });

      return { lead: updatedLead, customer };
    });
  }

  static async getCommissionReport(filters: { marketing_employee_id?: string; from_date?: string; to_date?: string }) {
    const where: any = {
      marketing_employee_id: { not: null }
    };

    if (filters.marketing_employee_id) {
      where.marketing_employee_id = filters.marketing_employee_id;
    }

    if (filters.from_date || filters.to_date) {
      where.created_at = {};
      if (filters.from_date) where.created_at.gte = new Date(filters.from_date);
      if (filters.to_date) {
         const toDate = new Date(filters.to_date);
         toDate.setHours(23, 59, 59, 999);
         where.created_at.lte = toDate;
      }
    }

    const customers = await prisma.customer.findMany({
      where,
      include: {
        marketing_employee: {
          select: { full_name: true, emp_id: true }
        },
        loan_accounts: {
          select: { loan_amount: true }
        }
      },
      orderBy: { created_at: "desc" }
    }) as unknown as CustomerForCommission[];

    const grouped = new Map<string, CommissionGroup>();
    
    for (const c of customers) {
      const empId = c.marketing_employee_id as string;
      if (!grouped.has(empId)) {
        grouped.set(empId, {
          employee_id: empId,
          emp_id: c.marketing_employee?.emp_id,
          full_name: c.marketing_employee?.full_name,
          total_conversions: 0,
          customers: []
        });
      }

      const group = grouped.get(empId)!;
      group.total_conversions += 1;
      
      const firstLoan = c.loan_accounts && c.loan_accounts.length > 0 ? c.loan_accounts[0] : null;
      const loan_amount = firstLoan && firstLoan.loan_amount ? firstLoan.loan_amount.toString() : "0";

      group.customers.push({
        customer_id: c.customer_id,
        full_name: c.full_name,
        created_at: c.created_at,
        loan_amount
      });
    }

    return Array.from(grouped.values());
  }
}
