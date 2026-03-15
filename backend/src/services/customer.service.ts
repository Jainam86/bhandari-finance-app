import { CustomerStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class CustomerService {
  /**
   * Generates next sequential Customer ID (CU001, CU002...)
   */
  private static async generateNextCustomerId(tx?: any): Promise<string> {
    const client = tx ?? prisma;
    const lastCustomer = await client.customer.findFirst({
      orderBy: { created_at: "desc" },
    });

    if (!lastCustomer || !lastCustomer.customer_id) {
      return "CU001";
    }

    const match = lastCustomer.customer_id.match(/^CU(\d+)$/);
    if (!match || !match[1]) {
      throw new Error(`Invalid existing customer_id format: ${lastCustomer.customer_id}`);
    }

    const num = parseInt(match[1], 10);
    const next = num + 1;
    return `CU${String(next).padStart(3, "0")}`;
  }

  static async listCustomers(filters: any, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;

    // Build Prisma `where` clause based on filters, e.g. status, search string, route
    const where: any = {};
    if (filters.status) {
      where.status = filters.status as CustomerStatus;
    }
    if (filters.search) {
      const searchStr = filters.search as string;
      where.OR = [
        { full_name: { contains: searchStr, mode: "insensitive" } },
        { customer_id: { contains: searchStr, mode: "insensitive" } },
        // TODO: phone search to be implemented later when we decide storage format
      ];
    }
    if (filters.route_id) {
      where.route_id = filters.route_id as string;
    }

    const [totalCount, customers] = await prisma.$transaction([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: "desc" }
      })
    ]);

    return {
      metadata: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit)
      },
      customers
    };
  }

  static async createCustomer(data: any, creatorId: string, tx?: any) {
    const client = tx ?? prisma;
    const nextId = await this.generateNextCustomerId(client);
    return client.customer.create({
      data: {
        customer_id: nextId,
        full_name: data.full_name,
        dob: data.dob ? new Date(data.dob) : null,
        occupation: data.occupation,
        business_type: data.business_type,
        religion: data.religion,
        area: data.area,
        zone: data.zone,
        route_id: data.route_id ?? null,
        referral_type: data.referral_type ?? null,
        referral_id: data.referral_id ?? null,
        referral_name: data.referral_name ?? null,
        marketing_employee_id: data.marketing_employee_id ?? null,
        document_collector_id: data.document_collector_id ?? null,
        form_filled_by_id: data.form_filled_by_id ?? null,
        notes: data.notes ?? null,
        phone_numbers: data.phone_numbers,
        house_address: data.house_address ?? null,
        shop_address: data.shop_address ?? null,
        house_location: data.house_location ?? null,
        shop_location: data.shop_location ?? null,
        status: "ACTIVE",
        created_by: creatorId,
      }
    });
  }

  static async getCustomerById(id: string) {
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        loan_accounts: {
          select: {
            id: true,
            loan_account_number: true,
            loan_amount: true,
            status: true,
            outstanding_balance: true,
            repayment_type: true,
            installment_amount: true,
          }
        }
      }
    });

    if (!customer) {
      throw { status: 404, message: "Customer not found", code: "NOT_FOUND" };
    }

    return customer;
  }

  static async updateCustomer(id: string, data: any) {
    // Check existence
    await this.getCustomerById(id);

    return prisma.customer.update({
      where: { id },
      data
    });
  }

  static async changeStatus(id: string, status: CustomerStatus, actorId: string) {
    // Check existence
    await this.getCustomerById(id);

    return prisma.customer.update({
      where: { id },
      data: {
        status,
        ...(status === "BLACKLISTED" ? { blacklist_override_by: actorId, blacklist_override_at: new Date() } : {})
      }
    });
  }

  static async approveCustomer(id: string, approverId: string) {
    // Check existence
    await this.getCustomerById(id);

    return prisma.customer.update({
      where: { id },
      data: {
        approved_by: approverId
      }
    });
  }
}
