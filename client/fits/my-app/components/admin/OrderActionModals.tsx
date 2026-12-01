"use client";

import React, { useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, Input, Modal, Textarea } from "@/components/ui";
import { Order } from "@/services/orders";
import { useCancelOrder, useRefundOrder } from "@/hooks/Orders/useOrders";
import { getOrderDisplayNumber } from "@/lib/orderInvoice";

const CANCEL_PRESETS = [
  "Customer requested cancellation",
  "Item out of stock",
  "Payment verification failed",
  "Duplicate order",
];

const REFUND_PRESETS = [
  "Customer returned item",
  "Item arrived damaged or defective",
  "Order cancelled after payment",
  "Price adjustment / partial credit",
];

/* ============================================================================
 * Cancel Order Modal
 * ============================================================================ */

interface CancelOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
}

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({
  isOpen,
  onClose,
  order,
}) => {
  const [reason, setReason] = useState("");
  const [restockItems, setRestockItems] = useState(true);
  const { mutate: cancelOrder, isPending } = useCancelOrder();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    cancelOrder(
      {
        id: order._id,
        payload: {
          reason: reason.trim(),
          restockItems,
        },
      },
      {
        onSuccess: () => {
          setReason("");
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel Order ${getOrderDisplayNumber(order)}`}
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-700">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            Cancelling this order will mark its status as{" "}
            <strong>Cancelled</strong>. If the customer has already paid, you
            can still process a refund afterward.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Quick reasons:</p>
          <div className="flex flex-wrap gap-2">
            {CANCEL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="text-xs px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label="Cancellation Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain why this order is being cancelled..."
          required
        />

        <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl bg-gray-50 border border-gray-200">
          <input
            type="checkbox"
            checked={restockItems}
            onChange={(e) => setRestockItems(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
          />
          <div>
            <p className="text-sm font-medium text-gray-900">
              Restock ordered items
            </p>
            <p className="text-xs text-gray-500">
              Return quantities from this order back to product inventory.
            </p>
          </div>
        </label>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Keep Order
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={!reason.trim()}
            isLoading={isPending}
          >
            Confirm Cancellation
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ============================================================================
 * Refund Management Modal
 * ============================================================================ */

interface RefundOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
}

export const RefundOrderModal: React.FC<RefundOrderModalProps> = ({
  isOpen,
  onClose,
  order,
}) => {
  const alreadyRefunded = Number(order.refund?.totalRefunded || 0);
  const remaining = Number(
    Math.max(0, Number(order.totalAmount || 0) - alreadyRefunded).toFixed(2),
  );

  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [reason, setReason] = useState("");
  const [restockItems, setRestockItems] = useState(false);

  const { mutate: refundOrder, isPending } = useRefundOrder();

  const numericAmount = Number(amount);
  const isValidAmount =
    !Number.isNaN(numericAmount) &&
    numericAmount > 0 &&
    numericAmount <= remaining;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount || !reason.trim()) return;

    refundOrder(
      {
        id: order._id,
        payload: {
          amount: numericAmount,
          reason: reason.trim(),
          restockItems,
        },
      },
      {
        onSuccess: () => {
          setReason("");
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Issue Refund · ${getOrderDisplayNumber(order)}`}
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Balance Summary */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
            <p className="text-[11px] uppercase text-gray-500 font-medium">
              Order Total
            </p>
            <p className="text-base font-bold text-gray-900 mt-0.5">
              ${(order.totalAmount ?? 0).toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
            <p className="text-[11px] uppercase text-gray-500 font-medium">
              Refunded
            </p>
            <p className="text-base font-bold text-rose-600 mt-0.5">
              ${alreadyRefunded.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
            <p className="text-[11px] uppercase text-blue-700 font-medium">
              Available
            </p>
            <p className="text-base font-bold text-blue-800 mt-0.5">
              ${remaining.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Input
                label="Refund Amount ($)"
                type="number"
                step="0.01"
                min="0.01"
                max={remaining}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAmount(remaining.toFixed(2))}
            >
              Full (${remaining.toFixed(2)})
            </Button>
          </div>
          {amount !== "" && !isValidAmount && (
            <p className="text-xs text-red-600">
              Enter an amount between $0.01 and ${remaining.toFixed(2)}.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Quick reasons:</p>
          <div className="flex flex-wrap gap-2">
            {REFUND_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="text-xs px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <Textarea
          label="Refund Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Document the reason for this refund..."
          required
        />

        <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl bg-gray-50 border border-gray-200">
          <input
            type="checkbox"
            checked={restockItems}
            onChange={(e) => setRestockItems(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
          />
          <div>
            <p className="text-sm font-medium text-gray-900">
              Restock items to inventory
            </p>
            <p className="text-xs text-gray-500">
              Check this if returned items are being added back to stock.
            </p>
          </div>
        </label>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!isValidAmount || !reason.trim()}
            isLoading={isPending}
            className="flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Process Refund
          </Button>
        </div>
      </form>
    </Modal>
  );
};
