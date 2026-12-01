import http from "./http";
import { ApiResponse } from "./products";

export type RevenuePeriod = "daily" | "weekly" | "monthly" | "yearly";

export interface DashboardSummary {
  totalOrders: number;
  totalProducts: number;
  totalCustomers: number;
  pendingOrders: number;
  lowStockProductsCount: number;
  outOfStockProductsCount: number;
  lowStockThreshold: number;
  totalRevenue: number;
}

export interface RevenuePoint {
  key: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface OrdersTimelinePoint {
  key: string;
  label: string;
  orders: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
}

export interface OrdersByStatusPoint {
  status:
    | "Pending"
    | "Processing"
    | "Shipped"
    | "Delivered"
    | "Cancelled"
    | "Refunded";
  count: number;
  revenue: number;
}

export interface CategorySalesPoint {
  category: string;
  revenue: number;
  unitsSold: number;
  ordersCount: number;
}

export interface TopSellingProduct {
  productId?: string;
  name: string;
  category: string;
  image?: string;
  stock?: number;
  unitsSold: number;
  revenue: number;
  ordersCount: number;
}

export interface DashboardChartsData {
  period: RevenuePeriod;
  periodRevenue: number;
  periodOrders: number;
  revenueOverview: RevenuePoint[];
  ordersOverview: {
    timeline: OrdersTimelinePoint[];
    byStatus: OrdersByStatusPoint[];
  };
  salesByCategory: CategorySalesPoint[];
  topSellingProducts: TopSellingProduct[];
}

export interface LowStockProduct {
  _id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  images?: string[];
  status?: "Draft" | "Published" | "Archived" | "Active";
  brand?: string | { _id: string; name: string };
}

export interface RecentOrderItem {
  product?: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface RecentOrder {
  _id: string;
  orderNumber?: string;
  user?: {
    _id: string;
    firstname?: string;
    lastname?: string;
    email?: string;
  };
  customerName?: string;
  customerEmail?: string;
  items: RecentOrderItem[];
  totalAmount: number;
  status:
    | "Pending"
    | "Processing"
    | "Shipped"
    | "Delivered"
    | "Cancelled"
    | "Refunded";
  createdAt: string;
}

export interface RecentCustomer {
  _id: string;
  firstname?: string;
  lastname?: string;
  email: string;
  phone?: string;
  status?: "active" | "blocked";
  isEmailVerified?: boolean;
  createdAt: string;
}

export interface DashboardOverview {
  summary: DashboardSummary;
  charts: DashboardChartsData;
  lowStockProducts: LowStockProduct[];
  recentOrders: RecentOrder[];
  recentCustomers: RecentCustomer[];
}

export interface DashboardOverviewParams {
  period?: RevenuePeriod;
  lowStockThreshold?: number;
}

export const dashboardService = {
  async getOverview(
    params?: DashboardOverviewParams,
  ): Promise<ApiResponse<DashboardOverview>> {
    const response = await http.get<ApiResponse<DashboardOverview>>(
      "/admin/dashboard",
      {
        params,
      },
    );
    return response.data;
  },
};
