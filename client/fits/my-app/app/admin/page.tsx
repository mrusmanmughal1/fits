"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Package,
  Users,
  Clock,
  AlertTriangle,
  RefreshCw,
  Plus,
  Edit2,
  ArrowRight,
  CheckCircle2,
  Inbox,
  Activity,
  UserPlus,
  Mail,
} from "lucide-react";
import { Badge, Button, Loader } from "@/components/ui";
import {
  RevenueOverviewChart,
  OrdersOverviewChart,
  SalesByCategoryChart,
  TopSellingProductsChart,
} from "@/components/admin/DashboardCharts";
import { useDashboardOverview } from "@/hooks/Dashboard/useDashboard";
import {
  RecentCustomer,
  RecentOrder,
  RevenuePeriod,
} from "@/services/dashboard";
import { cn } from "@/lib/utils";

function getOrderStatusStyle(status: RecentOrder["status"]) {
  switch (status) {
    case "Delivered":
      return "bg-green-100 text-green-700";
    case "Shipped":
      return "bg-indigo-100 text-indigo-700";
    case "Processing":
      return "bg-blue-100 text-blue-700";
    case "Cancelled":
      return "bg-red-100 text-red-700";
    case "Refunded":
      return "bg-purple-100 text-purple-700";
    case "Pending":
    default:
      return "bg-amber-100 text-amber-700";
  }
}

function getCustomerDisplay(order: RecentOrder) {
  if (order.customerName?.trim()) return order.customerName;
  const fullName = [order.user?.firstname, order.user?.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (fullName) return fullName;
  return order.customerEmail || order.user?.email || "Guest Customer";
}

function getRegisteredCustomerName(customer: RecentCustomer) {
  const fullName = [customer.firstname, customer.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || customer.email;
}

function getCustomerInitials(customer: RecentCustomer) {
  const first = customer.firstname?.trim()?.[0] || "";
  const last = customer.lastname?.trim()?.[0] || "";
  if (first || last) return `${first}${last}`.toUpperCase();
  return (customer.email?.[0] || "C").toUpperCase();
}

function formatShortDate(dateStr?: string) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<RevenuePeriod>("monthly");

  const {
    data: overview,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useDashboardOverview({ period });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4 max-w-xl mx-auto mt-10">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">
          Failed to load dashboard overview
        </h2>
        <p className="text-sm text-gray-500">
          Could not fetch your store&apos;s latest business metrics. Please try
          again.
        </p>
        <div className="pt-2">
          <Button onClick={() => refetch()} variant="outline">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const {
    summary,
    charts,
    lowStockProducts,
    recentOrders,
    recentCustomers = [],
  } = overview;

  const stats = [
    {
      name: "Total Orders",
      value: summary.totalOrders.toLocaleString(),
      subtitle:
        summary.totalOrders === 0
          ? "No orders yet"
          : `${summary.pendingOrders} pending`,
      icon: ShoppingBag,
      color: "bg-blue-500",
      href: "/admin/orders",
    },
    {
      name: "Total Products",
      value: summary.totalProducts.toLocaleString(),
      subtitle: "Manage catalog",
      icon: Package,
      color: "bg-indigo-500",
      href: "/admin/products",
    },
    {
      name: "Total Customers",
      value: summary.totalCustomers.toLocaleString(),
      subtitle: "Registered customers",
      icon: Users,
      color: "bg-emerald-500",
      href: "/admin/customers",
    },
    {
      name: "Pending Orders",
      value: summary.pendingOrders.toLocaleString(),
      subtitle:
        summary.pendingOrders > 0 ? "Needs attention" : "All caught up",
      icon: Clock,
      color: "bg-amber-500",
      highlight: summary.pendingOrders > 0,
      href: "/admin/orders",
    },
    {
      name: "Low Stock Products",
      value: summary.lowStockProductsCount.toLocaleString(),
      subtitle:
        summary.outOfStockProductsCount > 0
          ? `${summary.outOfStockProductsCount} out of stock (≤ ${summary.lowStockThreshold})`
          : `≤ ${summary.lowStockThreshold} units left`,
      icon: AlertTriangle,
      color: "bg-rose-500",
      highlight: summary.lowStockProductsCount > 0,
      href: "#low-stock-products",
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Dashboard Overview
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor orders, products, customers, and inventory health across
            your business.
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
          <Link href="/admin/products/new">
            <Button className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* 5 Business KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          const cardContent = (
            <div
              className={cn(
                "bg-white rounded-xl border p-5 shadow-sm hover:shadow-md transition-all h-full flex flex-col justify-between",
                stat.highlight ? "border-amber-200" : "border-gray-100",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500 truncate">
                    {stat.name}
                  </p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">
                    {stat.value}
                  </p>
                </div>
                <div
                  className={cn(
                    "w-11 h-11 rounded-lg flex items-center justify-center text-white shadow-sm shrink-0",
                    stat.color,
                  )}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-500">
                <span className="truncate">{stat.subtitle}</span>
                <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              </div>
            </div>
          );

          return stat.href.startsWith("/") ? (
            <Link key={stat.name} href={stat.href} className="block">
              {cardContent}
            </Link>
          ) : (
            <a key={stat.name} href={stat.href} className="block">
              {cardContent}
            </a>
          );
        })}
      </div>

      {/* Analytics Charts Row 1: Revenue & Orders Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <RevenueOverviewChart
            data={charts?.revenueOverview ?? []}
            period={period}
            onPeriodChange={setPeriod}
            periodRevenue={charts?.periodRevenue ?? 0}
            periodOrders={charts?.periodOrders ?? 0}
            isFetching={isFetching}
          />
        </div>
        <div className="xl:col-span-5">
          <OrdersOverviewChart
            timeline={charts?.ordersOverview?.timeline ?? []}
            byStatus={charts?.ordersOverview?.byStatus ?? []}
            period={period}
            periodOrders={charts?.periodOrders ?? 0}
            isFetching={isFetching}
          />
        </div>
      </div>

      {/* Analytics Charts Row 2: Sales by Category & Top-Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SalesByCategoryChart data={charts?.salesByCategory ?? []} />
        <TopSellingProductsChart data={charts?.topSellingProducts ?? []} />
      </div>

      {/* Recent Activity Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Recent Activity
              </h2>
              <p className="text-xs text-gray-500">
                Latest orders, newly registered customers, and inventory alerts
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 1. Recent Orders */}
          <div
            id="recent-orders"
            className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col"
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-blue-600" />
                <h3 className="text-base font-bold text-gray-900">
                  Recent Orders
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {summary.pendingOrders > 0 && (
                  <Badge variant="warning">
                    {summary.pendingOrders} Pending
                  </Badge>
                )}
                <Link
                  href="/admin/orders"
                  className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {recentOrders.length === 0 ? (
              <div className="p-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                <Inbox className="w-9 h-9 text-gray-300" />
                <p className="font-medium text-gray-900 text-sm">
                  No orders yet
                </p>
                <p className="text-xs text-gray-500">
                  Recent customer orders will appear here once placed.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 flex-1">
                {recentOrders.map((order) => {
                  const orderLabel =
                    order.orderNumber ||
                    `#${order._id.slice(-6).toUpperCase()}`;
                  const itemCount = order.items?.reduce(
                    (sum, item) => sum + (item.quantity || 1),
                    0,
                  );
                  return (
                    <Link
                      key={order._id}
                      href={`/admin/orders/${order._id}`}
                      className="p-4 px-5 hover:bg-gray-50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900">
                            {orderLabel}
                          </span>
                          <span
                            className={cn(
                              "px-2 py-0.5 text-[11px] font-medium rounded-full",
                              getOrderStatusStyle(order.status),
                            )}
                          >
                            {order.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 truncate">
                          {getCustomerDisplay(order)} · {itemCount || 0} item
                          {itemCount === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-gray-900">
                          ${(order.totalAmount ?? 0).toFixed(2)}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {formatShortDate(order.createdAt)}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Latest Registered Customers */}
          <div
            id="latest-customers"
            className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col"
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-gray-900">
                  Latest Customers
                </h3>
              </div>
              <Link
                href="/admin/customers"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentCustomers.length === 0 ? (
              <div className="p-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                <Users className="w-9 h-9 text-gray-300" />
                <p className="font-medium text-gray-900 text-sm">
                  No customers yet
                </p>
                <p className="text-xs text-gray-500">
                  Newly registered customer accounts will show up here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 flex-1">
                {recentCustomers.map((customer) => (
                  <Link
                    key={customer._id}
                    href={`/admin/customers/${customer._id}`}
                    className="p-4 px-5 hover:bg-gray-50 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {getCustomerInitials(customer)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {getRegisteredCustomerName(customer)}
                          </p>
                          {customer.status === "blocked" && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-red-100 text-red-700">
                              Blocked
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate flex items-center gap-1 mt-0.5">
                          <Mail className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">{customer.email}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={cn(
                          "inline-block px-2 py-0.5 text-[11px] font-medium rounded-full",
                          customer.isEmailVerified
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-600",
                        )}
                      >
                        {customer.isEmailVerified ? "Verified" : "Unverified"}
                      </span>
                      <p className="text-[11px] text-gray-400 mt-1">
                        {formatShortDate(customer.createdAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* 3. Low-Stock Alerts */}
          <div
            id="low-stock-products"
            className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col"
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                <h3 className="text-base font-bold text-gray-900 truncate">
                  Low-Stock Alerts
                </h3>
                <Badge
                  variant={
                    summary.lowStockProductsCount > 0 ? "warning" : "success"
                  }
                >
                  {summary.lowStockProductsCount}
                </Badge>
              </div>
              <Link
                href="/admin/products"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {lowStockProducts.length === 0 ? (
              <div className="p-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-emerald-500" />
                <p className="font-medium text-gray-900 text-sm">
                  Inventory looks healthy
                </p>
                <p className="text-xs text-gray-500">
                  All products have more than {summary.lowStockThreshold} units
                  in stock.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 flex-1 max-h-[380px] overflow-y-auto">
                {lowStockProducts.map((product) => (
                  <div
                    key={product._id}
                    className="p-4 px-5 hover:bg-gray-50 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {product.images?.[0] ? (
                          <img
                            src={product.images[0]}
                            alt={product.name}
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
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {product.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-gray-500 truncate">
                            {product.category}
                          </span>
                          <span className="text-xs text-gray-300">·</span>
                          <span className="text-xs font-medium text-gray-700">
                            ${(product.price ?? 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          "px-2 py-0.5 text-[11px] font-semibold rounded-full",
                          product.stock <= 0
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700",
                        )}
                      >
                        {product.stock <= 0
                          ? "Out of Stock"
                          : `${product.stock} left`}
                      </span>
                      <Link
                        href={`/admin/products/edit/${product._id}`}
                        aria-label={`Restock ${product.name}`}
                        title="Edit & Restock"
                        className="p-1.5 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
