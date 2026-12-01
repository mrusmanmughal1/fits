import http from "./http";
import { ApiResponse } from "./products";

export type OrderStatus =
  | "Pending"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled"
  | "Refunded";

export type PaymentStatus =
  | "Pending"
  | "Paid"
  | "Failed"
  | "Partially Refunded"
  | "Refunded";

export type PaymentMethod = "card" | "cod" | "bank_transfer" | "wallet";

export interface OrderActor {
  _id?: string;
  firstname?: string;
  lastname?: string;
  email?: string;
}

export interface OrderItem {
  product?:
    | string
    | {
        _id: string;
        name?: string;
        slug?: string;
        images?: string[];
        stock?: number;
        category?: string;
      };
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface ShippingAddress {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface RefundHistoryEntry {
  amount: number;
  reason: string;
  refundedAt: string;
  refundedBy?: OrderActor;
  restocked?: boolean;
}

export interface StatusHistoryEntry {
  status: string;
  note?: string;
  updatedAt: string;
  updatedBy?: OrderActor;
}

export interface Order {
  _id: string;
  orderNumber?: string;
  user?: {
    _id: string;
    firstname?: string;
    lastname?: string;
    email?: string;
    phone?: string;
    status?: "active" | "blocked";
    isEmailVerified?: boolean;
    createdAt?: string;
  };
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal?: number;
  shippingCost?: number;
  taxAmount?: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentDetails?: {
    transactionId?: string;
    cardLast4?: string;
    cardBrand?: string;
    paidAt?: string;
  };
  shippingAddress?: ShippingAddress;
  notes?: string;
  cancellation?: {
    cancelledAt?: string;
    reason?: string;
    cancelledBy?: OrderActor;
    restocked?: boolean;
  };
  refund?: {
    status: "None" | "Partial" | "Full";
    totalRefunded: number;
    history: RefundHistoryEntry[];
  };
  statusHistory?: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrdersQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentStatus?: string;
  startDate?: string;
  endDate?: string;
  sort?: string;
}

export interface AdminOrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts: Record<"all" | OrderStatus, number>;
}

export interface UpdateOrderStatusPayload {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  note?: string;
}

export interface CancelOrderPayload {
  reason: string;
  restockItems?: boolean;
}

export interface RefundOrderPayload {
  amount: number;
  reason: string;
  restockItems?: boolean;
}

export interface CreateOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  items: {
    product?: string;
    name: string;
    price: number;
    quantity: number;
    image?: string;
  }[];
  subtotal?: number;
  shippingCost?: number;
  taxAmount?: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  paymentMethod?: PaymentMethod;
  paymentDetails?: {
    transactionId?: string;
    cardLast4?: string;
    cardBrand?: string;
  };
  shippingAddress?: ShippingAddress;
  notes?: string;
}

export const ordersService = {
  async getAdminOrders(
    query?: AdminOrdersQuery,
  ): Promise<ApiResponse<AdminOrdersResponse>> {
    const response = await http.get("/admin/orders", { params: query });
    return response.data;
  },

  async getAdminOrderById(id: string): Promise<ApiResponse<Order>> {
    const response = await http.get(`/admin/orders/${id}`);
    return response.data;
  },

  async updateOrderStatus(
    id: string,
    payload: UpdateOrderStatusPayload,
  ): Promise<ApiResponse<Order>> {
    const response = await http.patch(`/admin/orders/${id}/status`, payload);
    return response.data;
  },

  async cancelOrder(
    id: string,
    payload: CancelOrderPayload,
  ): Promise<ApiResponse<Order>> {
    const response = await http.post(`/admin/orders/${id}/cancel`, payload);
    return response.data;
  },

  async refundOrder(
    id: string,
    payload: RefundOrderPayload,
  ): Promise<ApiResponse<Order>> {
    const response = await http.post(`/admin/orders/${id}/refund`, payload);
    return response.data;
  },

  async createOrder(payload: CreateOrderPayload): Promise<ApiResponse<Order>> {
    const response = await http.post("/orders", payload);
    return response.data;
  },
};
