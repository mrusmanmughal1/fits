"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Star,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  BadgeCheck,
  Clock,
  MessageSquare,
  Package,
  RefreshCw,
} from "lucide-react";
import {
  Button,
  DeleteConfirmModal,
  Loader,
  Modal,
  Pagination,
  Textarea,
} from "@/components/ui";
import {
  useAdminReviews,
  useDeleteAdminReview,
  useModerateReview,
} from "@/hooks/Reviews/useReviews";
import { AdminReviewItem, ReviewStatus } from "@/services/reviews";
import { cn } from "@/lib/utils";

const REJECTION_PRESETS = [
  "Contains inappropriate or offensive language",
  "Spam or promotional content",
  "Not relevant to this product",
  "Contains personal or private information",
];

function getStatusBadge(status: ReviewStatus) {
  switch (status) {
    case "approved":
      return { label: "Approved", classes: "bg-emerald-100 text-emerald-700" };
    case "rejected":
      return { label: "Rejected", classes: "bg-rose-100 text-rose-700" };
    case "pending":
    default:
      return { label: "Pending", classes: "bg-amber-100 text-amber-700" };
  }
}

function StarRatingDisplay({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            "w-4 h-4",
            star <= rating
              ? "fill-amber-400 text-amber-400"
              : "text-gray-200 fill-gray-200",
          )}
        />
      ))}
    </div>
  );
}

export default function AdminReviewsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState<
    "all" | "5" | "4" | "3" | "2" | "1"
  >("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ReviewStatus>("all");
  const [verifiedFilter, setVerifiedFilter] = useState<
    "all" | "true" | "false"
  >("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "highest" | "lowest">(
    "newest",
  );

  const [rejectTarget, setRejectTarget] = useState<AdminReviewItem | null>(
    null,
  );
  const [rejectionReason, setRejectionReason] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useAdminReviews({
    page,
    limit: 10,
    search: search.trim() || undefined,
    rating: ratingFilter,
    status: statusFilter,
    verified: verifiedFilter,
    sort,
  });

  const { mutate: moderateReview, isPending: isModerating } =
    useModerateReview();
  const { mutate: deleteReview, isPending: isDeleting } =
    useDeleteAdminReview();

  const summary = data?.summary;
  const reviews: AdminReviewItem[] = data?.data || [];
  const total = data?.total || 0;
  const ratingDist = summary?.ratingDistribution || {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };

  const handleApprove = (reviewId: string) => {
    moderateReview({ reviewId, status: "approved" });
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    moderateReview(
      {
        reviewId: rejectTarget._id,
        status: "rejected",
        rejectionReason: rejectionReason.trim() || undefined,
      },
      {
        onSuccess: () => {
          setRejectTarget(null);
          setRejectionReason("");
        },
      },
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteId) return;
    deleteReview(deleteId, {
      onSuccess: () => setDeleteId(null),
    });
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customer Reviews</h1>
          <p className="text-gray-500 mt-1">
            Moderate reviews, verify purchases, filter by star rating, and
            remove inappropriate feedback.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2"
        >
          <RefreshCw className={cn("w-4 h-4", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Reviews</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {(summary?.totalReviews ?? 0).toLocaleString()}
              </p>
              <div className="flex items-center gap-1.5 mt-2 text-xs text-gray-500">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  Avg <strong>{(summary?.averageRating ?? 0).toFixed(1)}</strong>{" "}
                  / 5.0
                </span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("pending");
            setPage(1);
          }}
          className={cn(
            "text-left bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all",
            (summary?.pendingReviews ?? 0) > 0
              ? "border-amber-200"
              : "border-gray-100",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Pending Approval
              </p>
              <p className="text-3xl font-bold text-amber-600 mt-2">
                {(summary?.pendingReviews ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">Awaiting moderation</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("approved");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Approved</p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">
                {(summary?.approvedReviews ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                {summary?.rejectedReviews ?? 0} rejected
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setVerifiedFilter("true");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Verified Purchases
              </p>
              <p className="text-3xl font-bold text-indigo-600 mt-2">
                {(summary?.verifiedPurchasesCount ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Confirmed buyer reviews
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white flex items-center justify-center">
              <BadgeCheck className="w-5 h-5" />
            </div>
          </div>
        </button>
      </div>

      {/* Filter by Star Rating Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setRatingFilter("all");
            setPage(1);
          }}
          className={cn(
            "px-3.5 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-2",
            ratingFilter === "all"
              ? "bg-primary text-white border-primary shadow-sm"
              : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50",
          )}
        >
          <span>All Ratings</span>
          <span
            className={cn(
              "text-xs px-2 py-0.5 rounded-full font-semibold",
              ratingFilter === "all"
                ? "bg-white/20 text-white"
                : "bg-gray-100 text-gray-600",
            )}
          >
            {summary?.totalReviews ?? 0}
          </span>
        </button>

        {([5, 4, 3, 2, 1] as const).map((star) => {
          const val = String(star) as "5" | "4" | "3" | "2" | "1";
          const active = ratingFilter === val;
          return (
            <button
              key={star}
              type="button"
              onClick={() => {
                setRatingFilter(val);
                setPage(1);
              }}
              className={cn(
                "px-3.5 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-1.5",
                active
                  ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50",
              )}
            >
              <span>{star}</span>
              <Star
                className={cn(
                  "w-3.5 h-3.5",
                  active
                    ? "fill-white text-white"
                    : "fill-amber-400 text-amber-400",
                )}
              />
              <span
                className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full font-semibold ml-0.5",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 text-gray-600",
                )}
              >
                {ratingDist[star] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Additional Filters */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search reviews by product, customer, title, or comment..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter by moderation status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | ReviewStatus);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by verified purchase"
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value as "all" | "true" | "false");
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="all">All Purchase Types</option>
            <option value="true">Verified Purchases Only</option>
            <option value="false">Unverified Reviews</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Sort reviews"
            value={sort}
            onChange={(e) => {
              setSort(
                e.target.value as "newest" | "oldest" | "highest" | "lowest",
              );
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="highest">Highest Rating</option>
            <option value="lowest">Lowest Rating</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="py-20">
            <Loader size="md" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="font-semibold text-gray-900">No reviews found</p>
            <p className="text-sm text-gray-500">
              Try adjusting your rating, status, or search filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {reviews.map((review) => {
              const statusBadge = getStatusBadge(review.status);
              return (
                <div
                  key={review._id}
                  className="p-6 hover:bg-gray-50/60 transition-colors flex flex-col lg:flex-row gap-5 justify-between"
                >
                  {/* Main Review Content */}
                  <div className="space-y-3 flex-1 min-w-0">
                    {/* Product + Status Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {review.product?.images?.[0] ? (
                            <img
                              src={review.product.images[0]}
                              alt={review.product.name}
                              className="w-full h-full object-contain"
                              onError={(e) => {
                                e.currentTarget.src =
                                  "https://placehold.co/80x80?text=P";
                              }}
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {review.product?._id ? (
                            <Link
                              href={`/admin/products/edit/${review.product._id}`}
                              className="font-bold text-sm text-gray-900 hover:text-primary transition-colors block truncate"
                            >
                              {review.product.name}
                            </Link>
                          ) : (
                            <p className="font-bold text-sm text-gray-500">
                              Deleted Product
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-gray-500">
                            <span className="font-medium text-gray-700">
                              {review.user?.name || "Customer"}
                            </span>
                            {review.user?.email && (
                              <span className="text-gray-400">
                                ({review.user.email})
                              </span>
                            )}
                            {review.isVerifiedPurchase && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <BadgeCheck className="w-3.5 h-3.5" />
                                Verified Purchase
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-full text-xs font-semibold",
                            statusBadge.classes,
                          )}
                        >
                          {statusBadge.label}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Rating + Title + Comment */}
                    <div className="space-y-1.5 pl-0 sm:pl-14">
                      <div className="flex items-center gap-2">
                        <StarRatingDisplay rating={review.rating} />
                        <span className="text-xs font-bold text-gray-700">
                          {review.rating}.0
                        </span>
                        {review.title && (
                          <span className="text-sm font-bold text-gray-900 ml-1">
                            {review.title}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                        {review.comment}
                      </p>
                      {review.status === "rejected" &&
                        review.rejectionReason && (
                          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5 inline-block mt-1">
                            <strong>Rejection reason:</strong>{" "}
                            {review.rejectionReason}
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Moderation Actions */}
                  <div className="flex lg:flex-col items-center lg:items-end justify-end gap-2 shrink-0 pl-0 sm:pl-14 lg:pl-0">
                    {review.status !== "approved" && (
                      <Button
                        size="sm"
                        disabled={isModerating}
                        onClick={() => handleApprove(review._id)}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve
                      </Button>
                    )}
                    {review.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isModerating}
                        onClick={() => {
                          setRejectTarget(review);
                          setRejectionReason("");
                        }}
                        className="flex items-center gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDeleteId(review._id)}
                      className="flex items-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" /> Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {total > 10 && (
          <div className="p-6 border-t border-gray-100 bg-gray-50/30">
            <Pagination
              currentPage={page}
              totalItems={total}
              pageSize={10}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Reject Review Modal */}
      {rejectTarget && (
        <Modal
          isOpen={Boolean(rejectTarget)}
          onClose={() => setRejectTarget(null)}
          title="Reject Customer Review"
          className="max-w-lg"
        >
          <form onSubmit={handleConfirmReject} className="space-y-5">
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-900">
                  {rejectTarget.user?.name || "Customer"}
                </span>
                <StarRatingDisplay rating={rejectTarget.rating} />
              </div>
              <p className="text-xs text-gray-600 line-clamp-2">
                {rejectTarget.comment}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">
                Quick reasons (optional):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    className="text-xs px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <Textarea
              label="Rejection Reason (optional)"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this review is being rejected..."
            />

            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" isLoading={isModerating}>
                Reject Review
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        title="Delete Review"
        description="Are you sure you want to permanently delete this inappropriate review? The product's average rating will be recalculated automatically."
      />
    </div>
  );
}
