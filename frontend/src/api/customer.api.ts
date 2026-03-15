import { apiClient } from "./client.api";

export interface CustomerFilters {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  route_id?: string;
}

export const getCustomers = async (filters: CustomerFilters) => {
  const params = new URLSearchParams();
  if (filters.page) params.append("page", filters.page.toString());
  if (filters.limit) params.append("limit", filters.limit.toString());
  if (filters.status && filters.status !== "ALL") params.append("status", filters.status);
  if (filters.search) params.append("search", filters.search);
  if (filters.route_id) params.append("route_id", filters.route_id);

  const { data } = await apiClient.get(`/customers?${params.toString()}`);
  return data.data;
};

export const getCustomerById = async (id: string) => {
  const { data } = await apiClient.get(`/customers/${id}`);
  return data.data;
};

export const updateCustomerStatus = async (id: string, status: string) => {
  const { data } = await apiClient.put(`/customers/${id}/status`, { status });
  return data.data;
};

export const approveCustomer = async (id: string) => {
  const { data } = await apiClient.post(`/customers/${id}/approve`);
  return data.data;
};
