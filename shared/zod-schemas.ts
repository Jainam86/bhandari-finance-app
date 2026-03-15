import { z } from "zod";

export const loginSchema = z.object({
  emp_id: z.string().min(1, "Employee ID is required"),
  password: z.string().min(1, "Password is required"),
});

export const employeeCreateSchema = z.object({
  full_name: z.string().min(1, "Full name is required"),
  dob: z.string().datetime().optional(), // Expected ISO date string
  phone_numbers: z.array(z.string()).min(1, "At least one phone number is required"),
  house_address: z.string().optional(),
  shop_address: z.string().optional(),
  house_location: z.string().min(1, "House location is required"),
  shop_location: z.string().optional(),
  joining_date: z.string().datetime(), // Expected ISO date string
  religion: z.string().optional(),
  notes: z.string().optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum([
    "ADMIN",
    "BACKEND",
    "CASHIER",
    "ACCOUNTANT",
    "MARKETING",
    "ROUTE_MANAGER",
    "COLLECTION_GUY",
    "PENDING_GUY"
  ])
});

export const employeeUpdateSchema = employeeCreateSchema.partial().omit({ password: true, role: true });

export const changeRoleSchema = z.object({
  new_role: z.enum([
    "ADMIN",
    "BACKEND",
    "CASHIER",
    "ACCOUNTANT",
    "MARKETING",
    "ROUTE_MANAGER",
    "COLLECTION_GUY",
    "PENDING_GUY"
  ]),
  notes: z.string().optional(),
});

export const customerCreateSchema = z.object({
  full_name: z.string().min(1, "Full name is required"),
  dob: z.string().datetime().optional(),
  occupation: z.string().optional(),
  business_type: z.string().optional(),
  religion: z.string().optional(),
  area: z.string().optional(),
  zone: z.string().optional(),
  route_id: z.string().uuid("Invalid route ID").optional().nullable(),
  referral_type: z.enum(["customer", "employee", "manual"]).optional(),
  referral_id: z.string().uuid("Invalid referral ID").optional().nullable(),
  referral_name: z.string().optional(),
  marketing_employee_id: z.string().uuid("Invalid marketing employee ID").optional().nullable(),
  document_collector_id: z.string().uuid("Invalid document collector ID").optional().nullable(),
  form_filled_by_id: z.string().uuid("Invalid form filler ID").optional().nullable(),
  notes: z.string().optional(),
  phone_numbers: z.array(z.string()).min(1, "At least one phone number is required"),
  house_address: z.string().optional(),
  shop_address: z.string().optional(),
  house_location: z.string().optional(),
  shop_location: z.string().optional(),
});

export const customerUpdateSchema = customerCreateSchema.partial();

export const customerStatusSchema = z.object({
  status: z.enum([
    "ACTIVE",
    "INACTIVE",
    "DEFAULTER",
    "CLOSED",
    "BLACKLISTED"
  ])
});
