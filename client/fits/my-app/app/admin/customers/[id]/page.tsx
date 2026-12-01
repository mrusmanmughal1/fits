"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  UserX,
  UserCheck,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  Printer,
  Eye,
  Inbox,
} from "lucide-react";
import { Button, Loader, Modal } from "@/components/ui";
import {
  useAdminCustomer,
  useUpdateCustomerStatus,
} from "@/hooks/Customers/useCustomers";
import {
  formatPaymentMethodLabel,
  getOrderDisplayNumber,
  getOrderStatusClasses,
  getPaymentStatusClasses,
  printOrderInvoice,
} from "@/lib/orderInvoice";
import { cn } from "@/lib/utils";

export default function AdminCustomerProfilePage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id || "";

  const { data, isLoading, isError } = useAdminCustomer(id);
  const { mutate: updateStatus, isPending: isUpdatingStatus } =
    useUpdateCustomerStatus();

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4">
          <h1 className="text-2xl font-bold text-gray-900">
            Customer Not Found
          </h1>
          <p className="text-sm text-gray-500">
            We couldn&apos;t load this customer profile. It may have been
            removed or the ID is invalid.
          </p>
          <div className="pt-2">
            <Link href="/admin/customers">
              <Button variant="outline" className="inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Customers
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { customer, metrics, addresses, orders } = data;
  const fullName =
    [customer.firstname, customer.lastname].filter(Boolean).join(" ").trim() ||
    customer.email;
  const initials = (
    `${customer.firstname?.[0] || ""}${customer.lastname?.[0] || ""}` ||
    customer.email?.[0] ||
    "C"
  ).toUpperCase();
  const isBlocked = customer.status === "blocked";
  const nextStatus: "active" | "blocked" = isBlocked ? "active" : "blocked";

  const handleConfirmToggle = () => {
    updateStatus(
      { id: customer._id, status: nextStatus },
      {
        onSuccess: () => setIsStatusModalOpen(false),
      },
    );
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Customers
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary font-bold text-xl flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-gray-900">{fullName}</h1>
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-xs font-semibold",
                    isBlocked
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700",
                  )}
                >
                  {isBlocked ? "Blocked" : "Active"}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium",
                    customer.isEmailVerified
                      ? "bg-blue-50 text-blue-700"
                      : "bg-gray-100 text-gray-600",
                  )}
                >
                  {customer.isEmailVerified ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Email Verified
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> Unverified
                    </>
                  )}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Customer since{" "}
                {new Date(customer.createdAt).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>

          <Button
            variant={isBlocked ? "primary" : "danger"}
            onClick={() => setIsStatusModalOpen(true)}
            className="flex items-center gap-2 self-start sm:self-auto"
          >
            {isBlocked ? (
              <>
                <UserCheck className="w-4 h-4" /> Unblock Customer
              </>
            ) : (
              <>
                <UserX className="w-4 h-4" /> Block Customer
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 4 Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">
                Total Spending
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                ${metrics.totalSpending.toFixed(2)}
              </p>
              {metrics.totalRefunded > 0 && (
                <p className="text-xs text-rose-600 mt-1">
                  ${metrics.totalRefunded.toFixed(2)} refunded
                </p>
              )}
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                {metrics.totalOrders}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {metrics.completedOrders} delivered · {metrics.pendingOrders}{" "}
                active
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">
                Average Order Value
              </p>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                ${metrics.averageOrderValue.toFixed(2)}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {metrics.lastOrderDate
                  ? `Last order ${new Date(metrics.lastOrderDate).toLocaleDateString()}`
                  : "No orders placed yet"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">
                Account Status
              </p>
              <p
                className={cn(
                  "text-2xl font-bold mt-1.5",
                  isBlocked ? "text-rose-600" : "text-emerald-600",
                )}
              >
                {isBlocked ? "Blocked" : "Active"}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {customer.lastLogin
                  ? `Last login ${new Date(customer.lastLogin).toLocaleDateString()}`
                  : "Never logged in"}
              </p>
            </div>
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center",
                isBlocked
                  ? "bg-rose-50 text-rose-600"
                  : "bg-emerald-50 text-emerald-600",
              )}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Order History */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Order History</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                All orders placed by {fullName}
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
              {orders.length} order{orders.length === 1 ? "" : "s"}
            </span>
          </div>

          {orders.length === 0 ? (
            <div className="p-14 text-center flex-1 flex flex-col items-center justify-center space-y-2">
              <Inbox className="w-10 h-10 text-gray-300" />
              <p className="font-semibold text-gray-900">No orders yet</p>
              <p className="text-sm text-gray-500">
                This customer hasn&apos;t placed any orders yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-3.5 font-semibold">Order #</th>
                    <th className="px-6 py-3.5 font-semibold">Date</th>
                    <th className="px-6 py-3.5 font-semibold">Payment</th>
                    <th className="px-6 py-3.5 font-semibold">Status</th>
                    <th className="px-6 py-3.5 font-semibold">Total</th>
                    <th className="px-6 py-3.5 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((order) => {
                    const orderNum = getOrderDisplayNumber(order);
                    const itemCount = order.items?.reduce(
                      (sum, i) => sum + (i.quantity || 1),
                      0,
                    );
                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Link
                            href={`/admin/orders/${order._id}`}
                            className="font-bold text-sm text-gray-900 hover:text-primary transition-colors"
                          >
                            {orderNum}
                          </Link>
                          <p className="text-xs text-gray-400">
                            {itemCount} item{itemCount === 1 ? "" : "s"}
                          </p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <p className="text-xs text-gray-600 mb-1">
                            {formatPaymentMethodLabel(order.paymentMethod)}
                          </p>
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
                          <span
                            className={cn(
                              "inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full",
                              getOrderStatusClasses(order.status),
                            )}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <p className="text-sm font-bold text-gray-900">
                            ${(order.totalAmount ?? 0).toFixed(2)}
                          </p>
                          {(order.refund?.totalRefunded ?? 0) > 0 && (
                            <p className="text-[11px] text-rose-600 font-medium">
                              -${order.refund!.totalRefunded.toFixed(2)}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="inline-flex gap-1">
                            <Link
                              href={`/admin/orders/${order._id}`}
                              title="View Order Details"
                              className="p-1.5 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => printOrderInvoice(order)}
                              title="Print Invoice"
                              className="p-1.5 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Col: Profile Info & Addresses */}
        <div className="space-y-6">
          {/* Contact & Account Profile */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-bold text-gray-900">
              Profile Details
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 text-gray-600">
                <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="truncate">{customer.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-600">
                <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                <span>{customer.phone || "No phone on file"}</span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-600">
                <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                <span>
                  Joined {new Date(customer.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-600">
                <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                <span>
                  {customer.lastLogin
                    ? `Last login ${new Date(customer.lastLogin).toLocaleString()}`
                    : "No recent login recorded"}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Addresses */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-bold text-gray-900">
                  Customer Addresses
                </h2>
              </div>
              <span className="text-xs font-semibold text-gray-500">
                {addresses.length}
              </span>
            </div>

            {addresses.length === 0 ? (
              <p className="text-sm text-gray-500">
                No saved or shipping addresses found for this customer.
              </p>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr, idx) => (
                  <div
                    key={addr._id || idx}
                    className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 space-y-1 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-gray-500 uppercase">
                        {addr.source === "order"
                          ? `Shipping (${addr.lastUsedOrderNumber || "Order"})`
                          : "Saved Address"}
                      </span>
                      {addr.isDefault && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary">
                          Default
                        </span>
                      )}
                    </div>
                    {addr.line1 && (
                      <p className="font-semibold text-gray-900">
                        {addr.line1}
                      </p>
                    )}
                    {addr.line2 && (
                      <p className="text-gray-600">{addr.line2}</p>
                    )}
                    <p className="text-gray-600">
                      {[addr.city, addr.state, addr.postalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {addr.country && (
                      <p className="text-gray-600">{addr.country}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Block / Unblock Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={
          nextStatus === "blocked"
            ? "Block Customer Account"
            : "Unblock Customer Account"
        }
      >
        <div className="space-y-5">
          <p className="text-sm text-gray-600 leading-relaxed">
            {nextStatus === "blocked" ? (
              <>
                Are you sure you want to block{" "}
                <strong className="text-gray-900">{fullName}</strong>? Active
                sessions will be revoked immediately.
              </>
            ) : (
              <>
                Unblock <strong className="text-gray-900">{fullName}</strong> so
                they can sign in and shop again?
              </>
            )}
          </p>
          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <Button
              variant="outline"
              onClick={() => setIsStatusModalOpen(false)}
              disabled={isUpdatingStatus}
            >
              Cancel
            </Button>
            <Button
              variant={nextStatus === "blocked" ? "danger" : "primary"}
              onClick={handleConfirmToggle}
              isLoading={isUpdatingStatus}
            >
              {nextStatus === "blocked" ? "Block Customer" : "Unblock Customer"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
