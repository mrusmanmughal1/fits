import http from "./http";
import { ApiResponse } from "./products";

export type DiscountType = "percentage" | "fixed";
export type CouponScope = "all" | "categories" | "products";
export type CouponLifecycleStatus =
  | "active"
  | "scheduled"
  | "expired"
  | "limit_reached"
  | "disabled";

export interface CouponProductRef {
  _id: string;
  name: string;
  category?: string;
  price?: number;
  images?: string[];
}

export interface Coupon {
  _id: string;
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  firstOrderOnly: boolean;
  scope: CouponScope;
  applicableCategories: string[];
  applicableProducts: (string | CouponProductRef)[];
  isActive: boolean;
  lifecycleStatus?: CouponLifecycleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CouponsSummary {
  totalCoupons: number;
  activeCoupons: number;
  expiredCoupons: number;
  totalRedemptions: number;
}

export interface AdminCouponsQuery {
  page?: number;
  limit?: number;
  search?: string;
  discountType?: "all" | DiscountType;
  status?: "all" | "active" | "scheduled" | "expired" | "disabled";
  scope?: "all" | CouponScope;
}

export interface AdminCouponsResponse {
  summary: CouponsSummary;
  data: Coupon[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SaveCouponPayload {
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  firstOrderOnly?: boolean;
  scope: CouponScope;
  applicableCategories?: string[];
  applicableProducts?: string[];
  isActive?: boolean;
}

export interface ValidateCouponPayload {
  code: string;
  customerEmail?: string;
  subtotal?: number;
  items?: {
    product?: string;
    category?: string;
    price: number;
    quantity: number;
  }[];
}

export interface ValidateCouponResponse {
  valid: boolean;
  coupon: {
    _id: string;
    code: string;
    description?: string;
    discountType: DiscountType;
    discountValue: number;
    maxDiscountAmount: number | null;
    minOrderAmount: number;
    firstOrderOnly: boolean;
    scope: CouponScope;
    applicableCategories: string[];
  };
  eligibleSubtotal: number;
  discountAmount: number;
  finalSubtotal: number;
}

export const couponsService = {
  async getAdminCoupons(
    query?: AdminCouponsQuery,
  ): Promise<ApiResponse<AdminCouponsResponse>> {
    const response = await http.get("/admin/coupons", { params: query });
    return response.data;
  },

  async getAdminCouponById(id: string): Promise<ApiResponse<Coupon>> {
    const response = await http.get(`/admin/coupons/${id}`);
    return response.data;
  },

  async createCoupon(
    payload: SaveCouponPayload,
  ): Promise<ApiResponse<Coupon>> {
    const response = await http.post("/admin/coupons", payload);
    return response.data;
  },

  async updateCoupon(
    id: string,
    payload: Partial<SaveCouponPayload>,
  ): Promise<ApiResponse<Coupon>> {
    const response = await http.put(`/admin/coupons/${id}`, payload);
    return response.data;
  },

  async toggleCoupon(id: string): Promise<ApiResponse<Coupon>> {
    const response = await http.patch(`/admin/coupons/${id}/toggle`);
    return response.data;
  },

  async deleteCoupon(id: string): Promise<ApiResponse<null>> {
    const response = await http.delete(`/admin/coupons/${id}`);
    return response.data;
  },

  async validateCoupon(
    payload: ValidateCouponPayload,
  ): Promise<ApiResponse<ValidateCouponResponse>> {
    const response = await http.post("/coupons/validate", payload);
    return response.data;
  },
};
