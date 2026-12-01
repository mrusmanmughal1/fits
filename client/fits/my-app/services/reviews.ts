import http from "./http";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface Review {
  _id: string;
  product: string;
  user: {
    _id: string;
    name: string;
    firstname?: string;
    lastname?: string;
    email?: string;
    avatar?: string;
  };
  rating: number;
  title?: string;
  comment: string;
  isVerifiedPurchase: boolean;
  status?: ReviewStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReviewItem {
  _id: string;
  product?: {
    _id: string;
    name: string;
    category?: string;
    images?: string[];
    slug?: string;
  };
  user: {
    _id: string;
    name: string;
    firstname?: string;
    lastname?: string;
    email?: string;
    avatar?: string;
  };
  rating: number;
  title?: string;
  comment: string;
  isVerifiedPurchase: boolean;
  status: ReviewStatus;
  rejectionReason?: string;
  moderatedAt?: string;
  moderatedBy?: {
    _id?: string;
    name?: string;
    email?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AdminReviewsSummary {
  totalReviews: number;
  pendingReviews: number;
  approvedReviews: number;
  rejectedReviews: number;
  verifiedPurchasesCount: number;
  averageRating: number;
  ratingDistribution: { 5: number; 4: number; 3: number; 2: number; 1: number };
}

export interface AdminReviewsQuery {
  page?: number;
  limit?: number;
  search?: string;
  rating?: "all" | "5" | "4" | "3" | "2" | "1";
  status?: "all" | ReviewStatus;
  verified?: "all" | "true" | "false";
  sort?: "newest" | "oldest" | "highest" | "lowest";
}

export interface AdminReviewsResponse {
  summary: AdminReviewsSummary;
  data: AdminReviewItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ReviewSummary {
  averageRating: number;
  reviewCount: number;
  distribution: { 5: number; 4: number; 3: number; 2: number; 1: number };
}

export interface ReviewsPage {
  data: Review[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  userReviewId: string | null;
}

export interface CreateReviewPayload {
  rating: number;
  title?: string;
  comment: string;
}

export const reviewsService = {
  async getReviews(
    productId: string,
    params?: { page?: number; limit?: number; sort?: string; rating?: number },
  ) {
    const res = await http.get(`/products/${productId}/reviews`, { params });
    return res.data as { message: string; data: ReviewsPage };
  },

  async getSummary(productId: string) {
    const res = await http.get(`/products/${productId}/reviews/summary`);
    return res.data as { message: string; data: ReviewSummary };
  },

  async createReview(productId: string, payload: CreateReviewPayload) {
    const res = await http.post(`/products/${productId}/reviews`, payload);
    return res.data as { message: string; data: Review };
  },

  async updateReview(
    productId: string,
    reviewId: string,
    payload: Partial<CreateReviewPayload>,
  ) {
    const res = await http.put(
      `/products/${productId}/reviews/${reviewId}`,
      payload,
    );
    return res.data as { message: string; data: Review };
  },

  async deleteReview(productId: string, reviewId: string) {
    const res = await http.delete(`/products/${productId}/reviews/${reviewId}`);
    return res.data as { message: string; data: null };
  },

  // Admin moderation endpoints
  async getAdminReviews(query?: AdminReviewsQuery) {
    const res = await http.get("/admin/reviews", { params: query });
    return res.data as { message: string; data: AdminReviewsResponse };
  },

  async moderateAdminReview(
    reviewId: string,
    payload: { status: ReviewStatus; rejectionReason?: string },
  ) {
    const res = await http.patch(`/admin/reviews/${reviewId}/status`, payload);
    return res.data as { message: string; data: AdminReviewItem };
  },

  async deleteAdminReview(reviewId: string) {
    const res = await http.delete(`/admin/reviews/${reviewId}`);
    return res.data as { message: string; data: null };
  },
};
