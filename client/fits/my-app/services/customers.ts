import http from "./http";
import { ApiResponse } from "./products";
import { Order } from "./orders";

export interface CustomerAddress {
  _id?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
  source?: "profile" | "order";
  lastUsedOrderNumber?: string;
}

export interface CustomerRecord {
  _id: string;
  firstname?: string;
  lastname?: string;
  email: string;
  phone?: string;
  role: "user" | "admin";
  status: "active" | "blocked";
  isEmailVerified?: boolean;
  lastLogin?: string;
  addresses?: CustomerAddress[];
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerListItem extends CustomerRecord {
  ordersCount: number;
  totalSpending: number;
  lastOrderDate?: string | null;
  addressesCount?: number;
}

export interface CustomersSummary {
  totalCustomers: number;
  activeCustomers: number;
  blockedCustomers: number;
  totalCustomerRevenue: number;
}

export interface AdminCustomersQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: "all" | "active" | "blocked";
  sort?: "newest" | "oldest" | "spending" | "orders";
}

export interface AdminCustomersResponse {
  summary: CustomersSummary;
  data: CustomerListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CustomerProfileMetrics {
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  totalSpending: number;
  totalRefunded: number;
  averageOrderValue: number;
  lastOrderDate?: string | null;
}

export interface CustomerProfileResponse {
  customer: CustomerRecord;
  metrics: CustomerProfileMetrics;
  addresses: CustomerAddress[];
  orders: Order[];
}

export const customersService = {
  async getAdminCustomers(
    query?: AdminCustomersQuery,
  ): Promise<ApiResponse<AdminCustomersResponse>> {
    const response = await http.get("/admin/customers", { params: query });
    return response.data;
  },

  async getAdminCustomerById(
    id: string,
  ): Promise<ApiResponse<CustomerProfileResponse>> {
    const response = await http.get(`/admin/customers/${id}`);
    return response.data;
  },

  async updateCustomerStatus(
    id: string,
    status: "active" | "blocked",
  ): Promise<ApiResponse<CustomerRecord>> {
    const response = await http.patch(`/admin/customers/${id}/status`, {
      status,
    });
    return response.data;
  },
};
