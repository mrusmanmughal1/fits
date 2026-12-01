"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { toast } from "react-hot-toast";
import {
  AdminOrdersQuery,
  CancelOrderPayload,
  ordersService,
  RefundOrderPayload,
  UpdateOrderStatusPayload,
} from "@/services/orders";

export function useAdminOrders(query?: AdminOrdersQuery) {
  return useQuery({
    queryKey: ["admin-orders", query],
    queryFn: async () => {
      const response = await ordersService.getAdminOrders(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useAdminOrder(id: string) {
  return useQuery({
    queryKey: ["admin-order", id],
    queryFn: async () => {
      const response = await ordersService.getAdminOrderById(id);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateOrderStatusPayload;
    }) => ordersService.updateOrderStatus(id, payload),
    onSuccess: (res, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Order status updated");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to update order status",
      );
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: CancelOrderPayload;
    }) => ordersService.cancelOrder(id, payload),
    onSuccess: (res, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(res.message || "Order cancelled");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to cancel order");
    },
  });
}

export function useRefundOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: RefundOrderPayload;
    }) => ordersService.refundOrder(id, payload),
    onSuccess: (res, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-order", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(res.message || "Refund processed");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to process refund");
    },
  });
}
