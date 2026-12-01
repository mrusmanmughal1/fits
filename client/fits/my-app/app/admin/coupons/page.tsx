"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Copy,
  Power,
  TicketPercent,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  Button,
  DeleteConfirmModal,
  Loader,
  Pagination,
} from "@/components/ui";
import {
  useAdminCoupons,
  useDeleteCoupon,
  useToggleCoupon,
} from "@/hooks/Coupons/useCoupons";
import {
  Coupon,
  CouponLifecycleStatus,
  CouponScope,
  DiscountType,
} from "@/services/coupons";
import { cn } from "@/lib/utils";

function getLifecycleBadge(status?: CouponLifecycleStatus) {
  switch (status) {
    case "active":
      return { label: "Active", classes: "bg-emerald-100 text-emerald-700" };
    case "scheduled":
      return { label: "Scheduled", classes: "bg-blue-100 text-blue-700" };
    case "expired":
      return { label: "Expired", classes: "bg-rose-100 text-rose-700" };
    case "limit_reached":
      return {
        label: "Limit Reached",
        classes: "bg-amber-100 text-amber-700",
      };
    case "disabled":
    default:
      return { label: "Disabled", classes: "bg-gray-200 text-gray-700" };
  }
}

export default function AdminCouponsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [discountType, setDiscountType] = useState<"all" | DiscountType>("all");
  const [scope, setScope] = useState<"all" | CouponScope>("all");
  const [status, setStatus] = useState<
    "all" | "active" | "scheduled" | "expired" | "disabled"
  >("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useAdminCoupons({
    page,
    limit: 10,
    search: search.trim() || undefined,
    discountType,
    scope,
    status,
  });

  const { mutate: toggleCoupon, isPending: isToggling } = useToggleCoupon();
  const { mutate: deleteCoupon, isPending: isDeleting } = useDeleteCoupon();

  const summary = data?.summary;
  const coupons: Coupon[] = data?.data || [];
  const total = data?.total || 0;

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied ${code}`);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    deleteCoupon(deleteId, {
      onSuccess: () => setDeleteId(null),
    });
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Coupons & Discounts
          </h1>
          <p className="text-gray-500 mt-1">
            Create percentage or fixed discounts with expiry dates, caps, usage
            limits, and product/category targeting.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2"
          >
            <RefreshCw
              className={cn("w-4 h-4", isFetching && "animate-spin")}
            />
            Refresh
          </Button>
          <Link href="/admin/coupons/new">
            <Button className="flex items-center gap-2">
              <Plus className="w-5 h-5" /> Create Coupon
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Coupons</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {(summary?.totalCoupons ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center">
              <TicketPercent className="w-5 h-5" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatus("active");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Active Coupons
              </p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">
                {(summary?.activeCoupons ?? 0).toLocaleString()}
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
            setStatus("expired");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Expired Coupons
              </p>
              <p className="text-3xl font-bold text-rose-600 mt-2">
                {(summary?.expiredCoupons ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-500 text-white flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Redemptions
              </p>
              <p className="text-3xl font-bold text-indigo-600 mt-2">
                {(summary?.totalRedemptions ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by coupon code or description..."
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
            aria-label="Filter by discount type"
            value={discountType}
            onChange={(e) => {
              setDiscountType(e.target.value as "all" | DiscountType);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="all">All Types</option>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount ($)</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by scope"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as "all" | CouponScope);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="all">All Scopes</option>
            <option value="categories">Category-Specific</option>
            <option value="products">Product-Specific</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(
                e.target.value as
                  | "all"
                  | "active"
                  | "scheduled"
                  | "expired"
                  | "disabled",
              );
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="scheduled">Scheduled</option>
            <option value="expired">Expired</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Code</th>
                <th className="px-6 py-4 font-semibold">Discount</th>
                <th className="px-6 py-4 font-semibold">Rules & Scope</th>
                <th className="px-6 py-4 font-semibold">Usage</th>
                <th className="px-6 py-4 font-semibold">Expiry</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20">
                    <Loader size="md" />
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <TicketPercent className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900">
                      No coupons found
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Create your first discount code to boost sales!
                    </p>
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => {
                  const statusBadge = getLifecycleBadge(coupon.lifecycleStatus);
                  const usagePct =
                    coupon.usageLimit && coupon.usageLimit > 0
                      ? Math.min(
                          100,
                          Math.round(
                            ((coupon.usedCount || 0) / coupon.usageLimit) * 100,
                          ),
                        )
                      : 0;

                  return (
                    <tr
                      key={coupon._id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm px-2.5 py-1 rounded-lg bg-gray-100 text-gray-900 border border-gray-200">
                            {coupon.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(coupon.code)}
                            title="Copy code"
                            className="p-1 text-gray-400 hover:text-primary rounded"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {coupon.description && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-1 max-w-[210px]">
                            {coupon.description}
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-gray-900">
                          {coupon.discountType === "percentage"
                            ? `${coupon.discountValue}% OFF`
                            : `$${coupon.discountValue.toFixed(2)} OFF`}
                        </p>
                        {coupon.maxDiscountAmount !== null &&
                          coupon.maxDiscountAmount !== undefined && (
                            <p className="text-xs text-gray-400">
                              Max cap: ${coupon.maxDiscountAmount.toFixed(2)}
                            </p>
                          )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[240px]">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700">
                            {coupon.scope === "all"
                              ? "All Products"
                              : coupon.scope === "categories"
                                ? `${coupon.applicableCategories.length} Categor${
                                    coupon.applicableCategories.length === 1
                                      ? "y"
                                      : "ies"
                                  }`
                                : `${coupon.applicableProducts.length} Product${
                                    coupon.applicableProducts.length === 1
                                      ? ""
                                      : "s"
                                  }`}
                          </span>
                          {coupon.minOrderAmount > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 text-gray-700">
                              Min ${coupon.minOrderAmount.toFixed(2)}
                            </span>
                          )}
                          {coupon.firstOrderOnly && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 text-purple-700">
                              First Order
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="w-28 space-y-1">
                          <p className="text-xs font-semibold text-gray-800">
                            {coupon.usedCount || 0} /{" "}
                            {coupon.usageLimit ?? "∞"}
                          </p>
                          {coupon.usageLimit && (
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  usagePct >= 100
                                    ? "bg-amber-500"
                                    : "bg-primary",
                                )}
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                          )}
                          {coupon.perUserLimit && (
                            <p className="text-[11px] text-gray-400">
                              {coupon.perUserLimit}/customer
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600">
                        {coupon.expiresAt ? (
                          <div>
                            <p>
                              {new Date(coupon.expiresAt).toLocaleDateString()}
                            </p>
                            <p className="text-gray-400">
                              {new Date(coupon.expiresAt).toLocaleTimeString(
                                [],
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </p>
                          </div>
                        ) : (
                          <span className="text-gray-400">No expiry</span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex px-2.5 py-1 rounded-full text-xs font-semibold",
                            statusBadge.classes,
                          )}
                        >
                          {statusBadge.label}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => toggleCoupon(coupon._id)}
                            title={
                              coupon.isActive
                                ? "Disable Coupon"
                                : "Enable Coupon"
                            }
                            className={cn(
                              "p-2 rounded-lg transition-all",
                              coupon.isActive
                                ? "text-emerald-600 hover:bg-emerald-50"
                                : "text-gray-400 hover:text-gray-700 hover:bg-gray-100",
                            )}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <Link
                            href={`/admin/coupons/edit/${coupon._id}`}
                            title="Edit Coupon"
                            className="p-2 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteId(coupon._id)}
                            title="Delete Coupon"
                            className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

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

      <DeleteConfirmModal
        isOpen={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        isLoading={isDeleting}
        title="Delete Coupon"
        description="Are you sure you want to permanently delete this coupon? Customers will no longer be able to apply it."
      />
    </div>
  );
}
