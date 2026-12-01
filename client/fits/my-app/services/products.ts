import http from "./http";
import { Product } from "@/types";

export type ProductStatus = "Draft" | "Published" | "Archived";

export interface ProductSEO {
  metaTitle?: string;
  metaDescription?: string;
}

export interface ProductQuery {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  search?: string;
  status?: string;
  limit?: number;
  page?: number;
  isFeatured?: boolean;
}

export interface ApiResponse<T> {
  message: string;
  data: T;
}

export interface CreateProductPayload {
  name: string;
  slug?: string;
  description: string;
  brand: string;
  category: string;
  price: number;
  discountPrice?: number;
  costPrice?: number;
  stock: number;
  minStockThreshold?: number;
  images: string[];
  specifications: {
    key: string;
    value: string;
  }[];
  features: string[];
  colors?: { name: string; value: string }[];
  sizes?: string[];
  dimensions?: string[];
  isFeatured: boolean;
  status: ProductStatus;
  seo?: ProductSEO;
}

export type PriceUpdateMode =
  | "set"
  | "increase_amount"
  | "decrease_amount"
  | "increase_percent"
  | "decrease_percent";

export type DiscountPriceUpdateMode = "set" | "clear" | "percent_off";
export type StockUpdateMode = "set" | "increase" | "decrease";

export interface BulkUpdateProductsPayload {
  ids: string[];
  priceAction?: {
    mode: PriceUpdateMode;
    value: number;
  };
  discountPriceAction?: {
    mode: DiscountPriceUpdateMode;
    value?: number;
  };
  stockAction?: {
    mode: StockUpdateMode;
    value: number;
  };
  status?: ProductStatus;
}

export interface BulkImportProductRow {
  _id?: string;
  name: string;
  slug?: string;
  description?: string;
  brand?: string;
  category: string;
  price: number;
  discountPrice?: number;
  stock?: number;
  images?: string[];
  features?: string[];
  isFeatured?: boolean;
  status?: ProductStatus;
  seo?: ProductSEO;
}

export interface BulkImportResult {
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  errors: { row: number; name: string; message: string }[];
}

export const productsService = {
  async getProducts(
    query?: ProductQuery,
  ): Promise<ApiResponse<{ data: Product[]; products?: Product[]; total: number }>> {
    const response = await http.get("/products", { params: query });
    return response.data;
  },

  async searchProductsQuick(
    q: string,
    limit = 6,
    signal?: AbortSignal,
  ): Promise<ApiResponse<{ data: Product[]; total: number }>> {
    const response = await http.get("/products/search", {
      params: { q, limit },
      signal,
    });
    return response.data;
  },

  async getProduct(id: string): Promise<ApiResponse<Product>> {
    const response = await http.get(`/products/${id}`);
    return response.data;
  },

  async createProduct(
    payload: CreateProductPayload,
  ): Promise<ApiResponse<Product>> {
    const response = await http.post("/admin/products", payload);
    return response.data;
  },

  async updateProduct(
    id: string,
    payload: Partial<CreateProductPayload>,
  ): Promise<ApiResponse<Product>> {
    const response = await http.put(`/admin/products/${id}`, payload);
    return response.data;
  },

  async deleteProduct(id: string): Promise<ApiResponse<void>> {
    const response = await http.delete(`/admin/products/${id}`);
    return response.data;
  },

  async bulkUpdateProducts(
    payload: BulkUpdateProductsPayload,
  ): Promise<ApiResponse<{ matchedCount: number; modifiedCount: number }>> {
    const response = await http.put("/admin/products/bulk-update", payload);
    return response.data;
  },

  async bulkImportProducts(
    products: BulkImportProductRow[],
  ): Promise<ApiResponse<BulkImportResult>> {
    const response = await http.post("/admin/products/bulk-import", {
      products,
    });
    return response.data;
  },

  async exportProducts(
    format: "csv" | "excel",
    query?: Pick<ProductQuery, "search" | "status" | "category" | "brand">,
  ): Promise<Blob> {
    const response = await http.get("/admin/products/export", {
      params: { format, ...query },
      responseType: "blob",
    });
    return response.data;
  },
};
