"use client";

import {
  keepPreviousData,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";
import {
  AdminReviewsQuery,
  CreateReviewPayload,
  reviewsService,
  ReviewStatus,
} from "@/services/reviews";
import { toast } from "react-hot-toast";

// ─── Public Queries ───────────────────────────────────────────────────────────

export function useReviews(
  productId: string,
  params?: { page?: number; limit?: number; sort?: string; rating?: number },
) {
  return useQuery({
    queryKey: ["reviews", productId, params],
    queryFn: async () => {
      const res = await reviewsService.getReviews(productId, params);
      return res.data;
    },
    enabled: !!productId,
    staleTime: 1000 * 60 * 2,
  });
}

export function useReviewSummary(productId: string) {
  return useQuery({
    queryKey: ["reviews-summary", productId],
    queryFn: async () => {
      const res = await reviewsService.getSummary(productId);
      return res.data;
    },
    enabled: !!productId,
    staleTime: 1000 * 60 * 2,
  });
}

// ─── Public Mutations ─────────────────────────────────────────────────────────

export function useCreateReview(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReviewPayload) =>
      reviewsService.createReview(productId, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
      queryClient.invalidateQueries({
        queryKey: ["reviews-summary", productId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      toast.success(res.message || "Review submitted successfully!");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to submit review");
    },
  });
}

export function useUpdateReview(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      reviewId,
      payload,
    }: {
      reviewId: string;
      payload: Partial<CreateReviewPayload>;
    }) => reviewsService.updateReview(productId, reviewId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
      queryClient.invalidateQueries({
        queryKey: ["reviews-summary", productId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      toast.success("Review updated!");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to update review");
    },
  });
}

export function useDeleteReview(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reviewId: string) =>
      reviewsService.deleteReview(productId, reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
      queryClient.invalidateQueries({
        queryKey: ["reviews-summary", productId],
      });
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      toast.success("Review deleted");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to delete review");
    },
  });
}

// ─── Admin Moderation Queries & Mutations ─────────────────────────────────────

export function useAdminReviews(query?: AdminReviewsQuery) {
  return useQuery({
    queryKey: ["admin-reviews", query],
    queryFn: async () => {
      const res = await reviewsService.getAdminReviews(query);
      return res.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useModerateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      reviewId,
      status,
      rejectionReason,
    }: {
      reviewId: string;
      status: ReviewStatus;
      rejectionReason?: string;
    }) =>
      reviewsService.moderateAdminReview(reviewId, { status, rejectionReason }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["reviews-summary"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(res.message || "Review status updated");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to moderate review",
      );
    },
  });
}

export function useDeleteAdminReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reviewId: string) =>
      reviewsService.deleteAdminReview(reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["reviews-summary"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Review deleted permanently");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to delete review");
    },
  });
}
