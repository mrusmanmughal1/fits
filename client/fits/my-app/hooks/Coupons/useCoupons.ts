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
  AdminCouponsQuery,
  couponsService,
  SaveCouponPayload,
  ValidateCouponPayload,
} from "@/services/coupons";

export function useAdminCoupons(query?: AdminCouponsQuery) {
  return useQuery({
    queryKey: ["admin-coupons", query],
    queryFn: async () => {
      const response = await couponsService.getAdminCoupons(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useAdminCoupon(id: string) {
  return useQuery({
    queryKey: ["admin-coupon", id],
    queryFn: async () => {
      const response = await couponsService.getAdminCouponById(id);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useCreateCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SaveCouponPayload) =>
      couponsService.createCoupon(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      toast.success(res.message || "Coupon created successfully");
    },
    onError: (error: AxiosError<{ message?: string; errors?: Record<string, string> }>) => {
      const firstFieldErr = error.response?.data?.errors
        ? Object.values(error.response.data.errors)[0]
        : undefined;
      toast.error(
        error.response?.data?.message ||
          firstFieldErr ||
          "Failed to create coupon",
      );
    },
  });
}

export function useUpdateCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<SaveCouponPayload>;
    }) => couponsService.updateCoupon(id, payload),
    onSuccess: (res, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      queryClient.invalidateQueries({ queryKey: ["admin-coupon", id] });
      toast.success(res.message || "Coupon updated successfully");
    },
    onError: (error: AxiosError<{ message?: string; errors?: Record<string, string> }>) => {
      const firstFieldErr = error.response?.data?.errors
        ? Object.values(error.response.data.errors)[0]
        : undefined;
      toast.error(
        error.response?.data?.message ||
          firstFieldErr ||
          "Failed to update coupon",
      );
    },
  });
}

export function useToggleCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => couponsService.toggleCoupon(id),
    onSuccess: (res, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      queryClient.invalidateQueries({ queryKey: ["admin-coupon", id] });
      toast.success(res.message || "Coupon status updated");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to toggle coupon");
    },
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => couponsService.deleteCoupon(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      toast.success("Coupon deleted successfully");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to delete coupon");
    },
  });
}

export function useValidateCoupon() {
  return useMutation({
    mutationFn: (payload: ValidateCouponPayload) =>
      couponsService.validateCoupon(payload),
  });
}
