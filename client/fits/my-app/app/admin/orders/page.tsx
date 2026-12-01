"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  Eye,
  Printer,
  Calendar,
  X,
  RefreshCw,
  Inbox,
} from "lucide-react";
import { Button, Loader, Pagination } from "@/components/ui";
import { useAdminOrders } from "@/hooks/Orders/useOrders";
import { Order, OrderStatus } from "@/services/orders";
import {
  formatPaymentMethodLabel,
  getOrderCustomerName,
  getOrderDisplayNumber,
  getOrderStatusClasses,
  getPaymentStatusClasses,
  printOrderInvoice,
} from "@/lib/orderInvoice";
import { cn } from "@/lib/utils";

const STATUS_TABS: { value: "all" | OrderStatus; label: string }[] = [
  { value: "all", label: "All Orders" },
  { value: "Pending", label: "Pending" },
  { value: "Processing", label: "Processing" },
  { value: "Shipped", label: "Shipped" },
  { value: "Delivered", label: "Delivered" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Refunded", label: "Refunded" },
];

export default function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data, isLoading, isFetching, refetch } = useAdminOrders({
    page,
    limit: 10,
    search: search.trim() || undefined,
    status: status !== "all" ? status : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const orders: Order[] = data?.data || [];
  const total = data?.total || 0;
  const statusCounts = data?.statusCounts;

  const hasActiveFilters = Boolean(
    search.trim() || status !== "all" || startDate || endDate,
  );

  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Orders</h1>
          <p className="text-gray-500 mt-1">
            View orders, update statuses, print invoices, and manage
            cancellations and refunds.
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

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const isActive = status === tab.value;
          const count = statusCounts?.[tab.value] ?? 0;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
              className={cn(
                "px-3.5 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 border",
                isActive
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "text-xs px-2 py-0.5 rounded-full font-semibold",
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 text-gray-600",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Date / Status Filter Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5 relative">
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Search by Order Number or Customer
          </label>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="e.g. ORD-20261130-ABCD or customer email..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Status
          </label>
          <select
            aria-label="Filter orders by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "all" | OrderStatus);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            {STATUS_TABS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> From Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> To Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="md:col-span-1 flex justify-end">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors inline-flex items-center justify-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Order #</th>
                <th className="px-6 py-4 font-semibold">Date</th>
                <th className="px-6 py-4 font-semibold">Customer</th>
                <th className="px-6 py-4 font-semibold">Items</th>
                <th className="px-6 py-4 font-semibold">Payment</th>
                <th className="px-6 py-4 font-semibold">Total</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-20">
                    <Loader size="md" />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <Inbox className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900">
                      No orders found
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      {hasActiveFilters
                        ? "Try adjusting your search query, status, or date range."
                        : "Customer orders will appear here once placed."}
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const orderNum = getOrderDisplayNumber(order);
                  const customerName = getOrderCustomerName(order);
                  const customerEmail =
                    order.customerEmail || order.user?.email || "";
                  const itemCount = order.items?.reduce(
                    (sum, item) => sum + (item.quantity || 1),
                    0,
                  );
                  const totalRefunded = order.refund?.totalRefunded || 0;

                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-gray-50 transition-colors group"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Link
                          href={`/admin/orders/${order._id}`}
                          className="font-bold text-gray-900 group-hover:text-primary transition-colors"
                        >
                          {orderNum}
                        </Link>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div>
                          {new Date(order.createdAt).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-gray-400">
                          {new Date(order.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-gray-900 truncate max-w-[200px]">
                          {customerName}
                        </p>
                        {customerEmail && (
                          <p className="text-xs text-gray-500 truncate max-w-[200px]">
                            {customerEmail}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {itemCount} item{itemCount === 1 ? "" : "s"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-xs font-medium text-gray-700 mb-1">
                          {formatPaymentMethodLabel(order.paymentMethod)}
                        </div>
                        <span
                          className={cn(
                            "inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-full border",
                            getPaymentStatusClasses(
                              order.paymentStatus || "Pending",
                            ),
                          )}
                        >
                          {order.paymentStatus || "Pending"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-bold text-gray-900">
                          ${(order.totalAmount ?? 0).toFixed(2)}
                        </div>
                        {totalRefunded > 0 && (
                          <div className="text-xs text-rose-600 font-medium">
                            Refunded: ${totalRefunded.toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex px-2.5 py-1 text-xs font-semibold rounded-full",
                            getOrderStatusClasses(order.status),
                          )}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link
                            href={`/admin/orders/${order._id}`}
                            aria-label={`View order ${orderNum}`}
                            title="View Complete Details"
                            className="p-2 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-all"
                          >
                            <Eye className="w-5 h-5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => printOrderInvoice(order)}
                            aria-label={`Print invoice for ${orderNum}`}
                            title="Print Invoice"
                            className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all"
                          >
                            <Printer className="w-5 h-5" />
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

        {/* Pagination */}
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
    </div>
  );
}
