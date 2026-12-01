import http from "./http";
import { ApiResponse } from "./products";

export interface ReportsQuery {
  startDate?: string;
  endDate?: string;
}

export interface SalesReportSummary {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  refundedOrders: number;
  grossSales: number;
  totalDiscounts: number;
  totalRefunds: number;
  netSales: number;
  totalUnitsSold: number;
  averageOrderValue: number;
}

export interface ProfitMarginSummary {
  grossRevenue: number;
  totalDiscounts: number;
  totalRefunds: number;
  netRevenue: number;
  totalCostOfGoods: number;
  grossProfit: number;
  profitMarginPercent: number;
  productsWithCostCount: number;
  totalProductsCount: number;
}

export interface MonthlyRevenuePoint {
  key: string;
  label: string;
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
  orders: number;
  unitsSold: number;
}

export interface BestSellingProductRow {
  productId: string;
  name: string;
  category: string;
  image?: string;
  currentStock: number;
  unitCost: number;
  unitsSold: number;
  ordersCount: number;
  revenue: number;
  totalCost: number;
  profit: number;
  marginPercent: number;
}

export interface BestCategoryRow {
  category: string;
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  revenueShare: number;
  totalCost: number;
  profit: number;
  marginPercent: number;
}

export interface CustomerAcquisitionPoint {
  key: string;
  label: string;
  newCustomers: number;
  cumulativeCustomers: number;
}

export interface CustomerAcquisitionData {
  summary: {
    totalCustomers: number;
    newCustomersInPeriod: number;
    purchasingCustomers: number;
    repeatCustomers: number;
    repeatCustomerRate: number;
  };
  timeline: CustomerAcquisitionPoint[];
}

export interface AdminReportsData {
  range: {
    startDate: string;
    endDate: string;
  };
  salesReport: SalesReportSummary;
  profitReport: ProfitMarginSummary;
  monthlyRevenue: MonthlyRevenuePoint[];
  bestSellingProducts: BestSellingProductRow[];
  bestPerformingCategories: BestCategoryRow[];
  customerAcquisition: CustomerAcquisitionData;
}

export const reportsService = {
  async getReports(
    query?: ReportsQuery,
  ): Promise<ApiResponse<AdminReportsData>> {
    const response = await http.get("/admin/reports", { params: query });
    return response.data;
  },

  async exportExcel(query?: ReportsQuery): Promise<Blob> {
    const response = await http.get("/admin/reports/export", {
      params: { ...query, format: "excel" },
      responseType: "blob",
    });
    return response.data;
  },
};
