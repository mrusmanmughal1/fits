import http from "./http";
import { ApiResponse } from "./products";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";
export type StockMovementType = "in" | "out" | "adjustment";

export interface InventorySummary {
  totalProducts: number;
  totalUnitsInStock: number;
  totalInventoryValue: number;
  outOfStockCount: number;
  lowStockCount: number;
  healthyStockCount: number;
}

export interface InventoryProduct {
  _id: string;
  name: string;
  slug?: string;
  category: string;
  price: number;
  stock: number;
  minStockThreshold: number;
  stockStatus: StockStatus;
  images?: string[];
  status?: string;
  brand?: string | { _id: string; name: string };
  updatedAt?: string;
}

export interface LowStockNotification {
  _id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  minStockThreshold: number;
  images?: string[];
  severity: "out_of_stock" | "low_stock";
}

export interface InventoryOverviewResponse {
  summary: InventorySummary;
  data: InventoryProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  lowStockNotifications: LowStockNotification[];
}

export interface InventoryQuery {
  page?: number;
  limit?: number;
  search?: string;
  stockFilter?: "all" | StockStatus;
  category?: string;
}

export interface AdjustStockPayload {
  productId: string;
  type: StockMovementType;
  quantity: number;
  reason: string;
  reference?: string;
}

export interface StockMovementEntry {
  _id: string;
  product?: {
    _id: string;
    name: string;
    category?: string;
    images?: string[];
    stock?: number;
    minStockThreshold?: number;
  };
  type: StockMovementType;
  quantity: number;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  reference?: string;
  performedBy?: {
    _id?: string;
    firstname?: string;
    lastname?: string;
    email?: string;
  };
  createdAt: string;
}

export interface StockMovementsQuery {
  page?: number;
  limit?: number;
  productId?: string;
  type?: "all" | StockMovementType;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export interface StockMovementsResponse {
  data: StockMovementEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface MovementReportTimelinePoint {
  date: string;
  label: string;
  stockIn: number;
  stockOut: number;
  netChange: number;
  events: number;
}

export interface MovementReportProductRow {
  productId: string;
  name: string;
  category: string;
  currentStock: number;
  minStockThreshold: number;
  stockIn: number;
  stockOut: number;
  netChange: number;
  movementsCount: number;
  totalVolume: number;
}

export interface InventoryMovementReport {
  range: {
    startDate: string;
    endDate: string;
  };
  summary: {
    movementsCount: number;
    totalStockIn: number;
    totalStockOut: number;
    netMovement: number;
    stockInEvents: number;
    stockOutEvents: number;
    adjustmentEvents: number;
  };
  timeline: MovementReportTimelinePoint[];
  byProduct: MovementReportProductRow[];
}

export interface MovementReportQuery {
  startDate?: string;
  endDate?: string;
}

export const inventoryService = {
  async getOverview(
    query?: InventoryQuery,
  ): Promise<ApiResponse<InventoryOverviewResponse>> {
    const response = await http.get("/admin/inventory", { params: query });
    return response.data;
  },

  async adjustStock(payload: AdjustStockPayload): Promise<ApiResponse<unknown>> {
    const response = await http.post("/admin/inventory/adjust", payload);
    return response.data;
  },

  async updateMinThreshold(
    productId: string,
    minStockThreshold: number,
  ): Promise<ApiResponse<{ _id: string; name: string; stock: number; minStockThreshold: number }>> {
    const response = await http.patch(`/admin/inventory/${productId}/threshold`, {
      minStockThreshold,
    });
    return response.data;
  },

  async getMovements(
    query?: StockMovementsQuery,
  ): Promise<ApiResponse<StockMovementsResponse>> {
    const response = await http.get("/admin/inventory/movements", {
      params: query,
    });
    return response.data;
  },

  async getMovementReport(
    query?: MovementReportQuery,
  ): Promise<ApiResponse<InventoryMovementReport>> {
    const response = await http.get("/admin/inventory/report", {
      params: { ...query, format: "json" },
    });
    return response.data;
  },

  async exportMovementReportCsv(query?: MovementReportQuery): Promise<Blob> {
    const response = await http.get("/admin/inventory/report", {
      params: { ...query, format: "csv" },
      responseType: "blob",
    });
    return response.data;
  },
};
