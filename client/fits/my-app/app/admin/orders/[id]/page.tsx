"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  XCircle,
  RotateCcw,
  User,
  Mail,
  Phone,
  CreditCard,
  MapPin,
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { Button, Input, Loader, Select } from "@/components/ui";
import {
  CancelOrderModal,
  RefundOrderModal,
} from "@/components/admin/OrderActionModals";
import {
  useAdminOrder,
  useUpdateOrderStatus,
} from "@/hooks/Orders/useOrders";
import { OrderActor, OrderStatus, PaymentStatus } from "@/services/orders";
import {
  formatPaymentMethodLabel,
  getOrderCustomerName,
  getOrderDisplayNumber,
  getOrderStatusClasses,
  getPaymentStatusClasses,
  printOrderInvoice,
} from "@/lib/orderInvoice";
import { cn } from "@/lib/utils";

function formatActorName(actor?: OrderActor) {
  if (!actor) return "Admin";
  const full = [actor.firstname, actor.lastname].filter(Boolean).join(" ").trim();
  return full || actor.email || "Admin";
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id || "";

  const { data: order, isLoading, isError } = useAdminOrder(id);
  const { mutate: updateStatus, isPending: isUpdatingStatus } =
    useUpdateOrderStatus();

  const [statusInput, setStatusInput] = useState<OrderStatus>("Pending");
  const [paymentStatusInput, setPaymentStatusInput] =
    useState<PaymentStatus>("Pending");
  const [statusNote, setStatusNote] = useState("");

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);

  useEffect(() => {
    if (order) {
      setStatusInput(order.status);
      setPaymentStatusInput(order.paymentStatus || "Pending");
    }
  }, [order]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4">
          <h1 className="text-2xl font-bold text-gray-900">Order Not Found</h1>
          <p className="text-gray-500 text-sm">
            We couldn&apos;t load this order. It may not exist or the ID is
            invalid.
          </p>
          <div className="pt-2">
            <Link href="/admin/orders">
              <Button variant="outline" className="inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Orders
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const orderNum = getOrderDisplayNumber(order);
  const customerName = getOrderCustomerName(order);
  const customerEmail = order.customerEmail || order.user?.email || "—";
  const customerPhone = order.customerPhone || order.user?.phone || "—";

  const subtotal =
    order.subtotal && order.subtotal > 0
      ? order.subtotal
      : order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = order.shippingCost ?? 0;
  const tax = order.taxAmount ?? 0;
  const discount = order.discountAmount ?? 0;
  const totalRefunded = order.refund?.totalRefunded ?? 0;
  const remainingRefundable = Number(
    Math.max(0, (order.totalAmount ?? 0) - totalRefunded).toFixed(2),
  );
  const netAmount = Math.max(0, (order.totalAmount ?? 0) - totalRefunded);

  const canCancel =
    order.status !== "Cancelled" &&
    order.status !== "Delivered" &&
    order.status !== "Refunded";

  const canRefund = remainingRefundable > 0;

  const hasStatusChanges =
    statusInput !== order.status ||
    paymentStatusInput !== (order.paymentStatus || "Pending") ||
    Boolean(statusNote.trim());

  const handleStatusSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasStatusChanges) return;
    updateStatus(
      {
        id: order._id,
        payload: {
          status: statusInput,
          paymentStatus: paymentStatusInput,
          ...(statusNote.trim() ? { note: statusNote.trim() } : {}),
        },
      },
      {
        onSuccess: () => setStatusNote(""),
      },
    );
  };

  const addr = order.shippingAddress;
  const hasAddress = Boolean(
    addr?.line1 || addr?.city || addr?.state || addr?.postalCode || addr?.country,
  );

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Top Bar */}
      <div>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Order {orderNum}
              </h1>
              <span
                className={cn(
                  "px-3 py-1 text-xs font-semibold rounded-full",
                  getOrderStatusClasses(order.status),
                )}
              >
                {order.status}
              </span>
              <span
                className={cn(
                  "px-3 py-1 text-xs font-semibold rounded-full border",
                  getPaymentStatusClasses(order.paymentStatus || "Pending"),
                )}
              >
                Payment: {order.paymentStatus || "Pending"}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Placed on {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => printOrderInvoice(order)}
              className="flex items-center gap-2"
            >
              <Printer className="w-4 h-4" /> Print Invoice
            </Button>
            {canRefund && (
              <Button
                variant="outline"
                onClick={() => setIsRefundOpen(true)}
                className="flex items-center gap-2 text-purple-700 border-purple-200 hover:bg-purple-50"
              >
                <RotateCcw className="w-4 h-4" /> Issue Refund
              </Button>
            )}
            {canCancel && (
              <Button
                variant="danger"
                onClick={() => setIsCancelOpen(true)}
                className="flex items-center gap-2"
              >
                <XCircle className="w-4 h-4" /> Cancel Order
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Cancellation Banner */}
      {order.status === "Cancelled" && order.cancellation && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-rose-800">
            <p className="font-bold">
              Order Cancelled
              {order.cancellation.cancelledAt
                ? ` on ${new Date(order.cancellation.cancelledAt).toLocaleString()}`
                : ""}
            </p>
            {order.cancellation.reason && (
              <p>
                <strong>Reason:</strong> {order.cancellation.reason}
              </p>
            )}
            <p className="text-xs text-rose-700">
              By {formatActorName(order.cancellation.cancelledBy)} ·{" "}
              {order.cancellation.restocked
                ? "Inventory items were restocked"
                : "Inventory was not restocked"}
            </p>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ordered Items & Totals */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-bold text-gray-900">
                  Order Items ({order.items.length})
                </h2>
              </div>
            </div>

            <div className="divide-y divide-gray-100">
              {order.items.map((item, idx) => {
                const productObj =
                  item.product && typeof item.product === "object"
                    ? item.product
                    : null;
                const productId = productObj
                  ? productObj._id
                  : typeof item.product === "string"
                    ? item.product
                    : undefined;
                const thumb = item.image || productObj?.images?.[0];

                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="p-5 px-6 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.name}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://placehold.co/100x100?text=P";
                            }}
                          />
                        ) : (
                          <Package className="w-6 h-6 text-gray-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        {productId ? (
                          <Link
                            href={`/admin/products/edit/${productId}`}
                            className="font-semibold text-gray-900 hover:text-primary transition-colors block truncate"
                          >
                            {item.name}
                          </Link>
                        ) : (
                          <p className="font-semibold text-gray-900 truncate">
                            {item.name}
                          </p>
                        )}
                        <p className="text-xs text-gray-500 mt-0.5">
                          ${item.price.toFixed(2)} × {item.quantity}
                          {productObj?.category
                            ? ` · ${productObj.category}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-gray-900">
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Totals Footer */}
            <div className="p-6 bg-gray-50/70 border-t border-gray-100 space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>${shipping.toFixed(2)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>Tax</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>-${discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-200">
                <span>Order Total</span>
                <span>${(order.totalAmount ?? 0).toFixed(2)}</span>
              </div>
              {totalRefunded > 0 && (
                <>
                  <div className="flex justify-between text-rose-600 font-semibold">
                    <span>Total Refunded</span>
                    <span>-${totalRefunded.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-gray-900 pt-1">
                    <span>Net Balance</span>
                    <span>${netAmount.toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Refund Management Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-purple-600" />
                <h2 className="text-lg font-bold text-gray-900">
                  Refund Management
                </h2>
              </div>
              {canRefund && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsRefundOpen(true)}
                  className="flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Issue Refund
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-gray-50 border border-gray-100 p-3.5">
                <p className="text-xs text-gray-500">Refund Status</p>
                <p className="text-sm font-bold text-gray-900 mt-1">
                  {order.refund?.status || "None"}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-100 p-3.5">
                <p className="text-xs text-gray-500">Total Refunded</p>
                <p className="text-sm font-bold text-rose-600 mt-1">
                  ${totalRefunded.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-100 p-3.5">
                <p className="text-xs text-gray-500">Remaining Refundable</p>
                <p className="text-sm font-bold text-gray-900 mt-1">
                  ${remainingRefundable.toFixed(2)}
                </p>
              </div>
            </div>

            {order.refund?.history && order.refund.history.length > 0 ? (
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {order.refund.history.map((entry, idx) => (
                  <div
                    key={idx}
                    className="p-4 flex items-start justify-between gap-4 bg-white"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-rose-600">
                          -${entry.amount.toFixed(2)}
                        </span>
                        {entry.restocked && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Restocked
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-700">{entry.reason}</p>
                      <p className="text-xs text-gray-400">
                        Processed by {formatActorName(entry.refundedBy)} on{" "}
                        {new Date(entry.refundedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                No refunds have been issued for this order.
              </p>
            )}
          </div>

          {/* Order Activity / Status History */}
          {order.statusHistory && order.statusHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-500" />
                <h2 className="text-lg font-bold text-gray-900">
                  Order Timeline
                </h2>
              </div>

              <div className="space-y-4">
                {[...order.statusHistory].reverse().map((event, idx) => (
                  <div key={idx} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-1" />
                      {idx < order.statusHistory!.length - 1 && (
                        <div className="w-px flex-1 bg-gray-200 my-1" />
                      )}
                    </div>
                    <div className="pb-3 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">
                          {event.status}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(event.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      {event.note && (
                        <p className="text-sm text-gray-600 mt-0.5">
                          {event.note}
                        </p>
                      )}
                      {event.updatedBy && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          by {formatActorName(event.updatedBy)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Status Update, Customer, Payment, Shipping */}
        <div className="space-y-6">
          {/* Update Order Status */}
          <form
            onSubmit={handleStatusSave}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-gray-900">
              Update Order Status
            </h2>

            <Select
              label="Order Status"
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value as OrderStatus)}
              options={[
                { label: "Pending", value: "Pending" },
                { label: "Processing", value: "Processing" },
                { label: "Shipped", value: "Shipped" },
                { label: "Delivered", value: "Delivered" },
                { label: "Cancelled", value: "Cancelled" },
                { label: "Refunded", value: "Refunded" },
              ]}
            />

            <Select
              label="Payment Status"
              value={paymentStatusInput}
              onChange={(e) =>
                setPaymentStatusInput(e.target.value as PaymentStatus)
              }
              options={[
                { label: "Pending", value: "Pending" },
                { label: "Paid", value: "Paid" },
                { label: "Failed", value: "Failed" },
                { label: "Partially Refunded", value: "Partially Refunded" },
                { label: "Refunded", value: "Refunded" },
              ]}
            />

            <Input
              label="Timeline Note (optional)"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="e.g. Shipped via DHL #12345"
            />

            <Button
              type="submit"
              className="w-full"
              disabled={!hasStatusChanges}
              isLoading={isUpdatingStatus}
            >
              Save Status Update
            </Button>
          </form>

          {/* Customer Information */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-gray-900">
                Customer Information
              </h2>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-gray-900 text-base">
                {customerName}
              </p>
              <p className="text-gray-600 flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="truncate">{customerEmail}</span>
              </p>
              <p className="text-gray-600 flex items-center gap-2">
                <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                <span>{customerPhone}</span>
              </p>
              {order.user && (
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span>Registered Account</span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full font-semibold",
                      order.user.status === "blocked"
                        ? "bg-red-50 text-red-700"
                        : "bg-emerald-50 text-emerald-700",
                    )}
                  >
                    {order.user.status || "active"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Payment Information */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-gray-900">
                Payment Information
              </h2>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Method</span>
                <span className="font-semibold text-gray-900">
                  {formatPaymentMethodLabel(order.paymentMethod)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Status</span>
                <span
                  className={cn(
                    "px-2.5 py-0.5 text-xs font-semibold rounded-full border",
                    getPaymentStatusClasses(order.paymentStatus || "Pending"),
                  )}
                >
                  {order.paymentStatus || "Pending"}
                </span>
              </div>
              {order.paymentDetails?.cardLast4 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Card</span>
                  <span className="font-medium text-gray-900">
                    {order.paymentDetails.cardBrand || "Card"} ••••{" "}
                    {order.paymentDetails.cardLast4}
                  </span>
                </div>
              )}
              {order.paymentDetails?.transactionId && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500 shrink-0">Transaction ID</span>
                  <span className="font-mono text-xs text-gray-800 truncate">
                    {order.paymentDetails.transactionId}
                  </span>
                </div>
              )}
              {order.paymentDetails?.paidAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Paid At</span>
                  <span className="text-gray-700 text-xs">
                    {new Date(order.paymentDetails.paidAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Shipping Address */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-gray-900">
                Shipping Address
              </h2>
            </div>

            {hasAddress ? (
              <div className="text-sm text-gray-600 space-y-1">
                {addr?.line1 && (
                  <p className="font-medium text-gray-900">{addr.line1}</p>
                )}
                {addr?.line2 && <p>{addr.line2}</p>}
                <p>
                  {[addr?.city, addr?.state, addr?.postalCode]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {addr?.country && <p>{addr.country}</p>}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                No shipping address recorded for this order.
              </p>
            )}

            {order.notes && (
              <div className="pt-3 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1 mb-1">
                  <FileText className="w-3.5 h-3.5" /> Order Notes
                </p>
                <p className="text-sm text-gray-700">{order.notes}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <CancelOrderModal
        isOpen={isCancelOpen}
        onClose={() => setIsCancelOpen(false)}
        order={order}
      />

      <RefundOrderModal
        key={`refund-${order._id}-${totalRefunded}`}
        isOpen={isRefundOpen}
        onClose={() => setIsRefundOpen(false)}
        order={order}
      />
    </div>
  );
}
