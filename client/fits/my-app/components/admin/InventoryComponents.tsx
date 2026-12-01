"use client";

import React, { useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  Bell,
  BarChart3,
} from "lucide-react";
import { Button, Input, Modal, Textarea } from "@/components/ui";
import {
  MovementReportTimelinePoint,
  StockMovementType,
} from "@/services/inventory";
import {
  useAdjustStock,
  useUpdateMinThreshold,
} from "@/hooks/Inventory/useInventory";
import { cn } from "@/lib/utils";

const REASON_PRESETS: Record<StockMovementType, string[]> = {
  in: [
    "Supplier purchase order received",
    "Customer return restocked",
    "Warehouse transfer in",
    "Initial stock count",
  ],
  out: [
    "Manual order fulfillment",
    "Damaged or defective item",
    "Lost / shrinkage",
    "Promotional sample",
  ],
  adjustment: [
    "Physical inventory audit reconciliation",
    "Correction of previous entry",
    "Cycle count update",
  ],
};

/* ============================================================================
 * 1. Stock In / Stock Out / Direct Adjustment Modal
 * ============================================================================ */

export interface StockTargetProduct {
  _id: string;
  name: string;
  stock: number;
  minStockThreshold: number;
}

interface StockAdjustModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: StockTargetProduct | null;
  initialType?: StockMovementType;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({
  isOpen,
  onClose,
  product,
  initialType = "in",
}) => {
  const [type, setType] = useState<StockMovementType>(initialType);
  const [quantity, setQuantity] = useState<string>(
    initialType === "adjustment" ? String(product?.stock ?? 0) : "1",
  );
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");

  const { mutate: adjustStock, isPending } = useAdjustStock();

  if (!product) return null;

  const currentStock = product.stock ?? 0;
  const qtyNum = Math.floor(Number(quantity));
  const isValidQty =
    quantity !== "" &&
    !Number.isNaN(qtyNum) &&
    (type === "adjustment" ? qtyNum >= 0 : qtyNum > 0) &&
    (type !== "out" || qtyNum <= currentStock);

  const nextStock = !isValidQty
    ? currentStock
    : type === "in"
      ? currentStock + qtyNum
      : type === "out"
        ? Math.max(0, currentStock - qtyNum)
        : qtyNum;

  const delta = nextStock - currentStock;

  const handleSwitchType = (nextType: StockMovementType) => {
    setType(nextType);
    setQuantity(nextType === "adjustment" ? String(currentStock) : "1");
    setReason("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidQty || !reason.trim()) return;

    adjustStock(
      {
        productId: product._id,
        type,
        quantity: qtyNum,
        reason: reason.trim(),
        reference: reference.trim() || undefined,
      },
      {
        onSuccess: () => {
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Adjust Inventory Stock"
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 truncate">
              {product.name}
            </p>
            <p className="text-xs text-gray-500">
              Min threshold: {product.minStockThreshold} units
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-gray-500">Current Stock</p>
            <p className="text-lg font-bold text-gray-900">{currentStock}</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleSwitchType("in")}
            className={cn(
              "p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all",
              type === "in"
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-gray-200 text-gray-600 hover:bg-gray-50",
            )}
          >
            <ArrowDownCircle className="w-5 h-5" />
            Stock In (+)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchType("out")}
            className={cn(
              "p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all",
              type === "out"
                ? "border-rose-500 bg-rose-50 text-rose-700"
                : "border-gray-200 text-gray-600 hover:bg-gray-50",
            )}
          >
            <ArrowUpCircle className="w-5 h-5" />
            Stock Out (-)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchType("adjustment")}
            className={cn(
              "p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all",
              type === "adjustment"
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-gray-200 text-gray-600 hover:bg-gray-50",
            )}
          >
            <SlidersHorizontal className="w-5 h-5" />
            Set Exact
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Input
              label={
                type === "in"
                  ? "Quantity to Add"
                  : type === "out"
                    ? "Quantity to Remove"
                    : "New Exact Stock"
              }
              type="number"
              min={type === "adjustment" ? 0 : 1}
              max={type === "out" ? currentStock : undefined}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
            {type === "out" && qtyNum > currentStock && (
              <p className="text-xs text-rose-600 mt-1">
                Max removable quantity is {currentStock}.
              </p>
            )}
          </div>
          <Input
            label="Reference (optional)"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. PO-1042 or Audit #3"
          />
        </div>

        {/* Live Preview */}
        <div className="rounded-xl border border-gray-200 bg-white p-3.5 flex items-center justify-between text-sm">
          <span className="text-gray-600 font-medium">Resulting Stock</span>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">{currentStock}</span>
            <span className="text-gray-400">→</span>
            <span className="font-bold text-gray-900">{nextStock}</span>
            <span
              className={cn(
                "text-xs font-semibold px-2 py-0.5 rounded-full",
                delta > 0
                  ? "bg-emerald-100 text-emerald-700"
                  : delta < 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-gray-100 text-gray-600",
              )}
            >
              {delta > 0 ? `+${delta}` : delta}
            </span>
          </div>
        </div>

        {/* Quick Reason Presets */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Quick reasons:</p>
          <div className="flex flex-wrap gap-1.5">
            {REASON_PRESETS[type].map((preset) => (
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
          label="Adjustment Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Document why stock is being adjusted..."
          required
        />

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!isValidQty || !reason.trim()}
            isLoading={isPending}
          >
            {type === "in"
              ? "Record Stock In"
              : type === "out"
                ? "Record Stock Out"
                : "Save Adjustment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ============================================================================
 * 2. Minimum Stock Threshold Modal
 * ============================================================================ */

interface ThresholdModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: StockTargetProduct | null;
}

export const ThresholdModal: React.FC<ThresholdModalProps> = ({
  isOpen,
  onClose,
  product,
}) => {
  const [threshold, setThreshold] = useState<string>(
    String(product?.minStockThreshold ?? 10),
  );
  const { mutate: updateThreshold, isPending } = useUpdateMinThreshold();

  if (!product) return null;

  const numVal = Math.floor(Number(threshold));
  const isValid = threshold !== "" && !Number.isNaN(numVal) && numVal >= 0;

  const willTriggerLowStock =
    isValid && product.stock > 0 && product.stock <= numVal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    updateThreshold(
      { productId: product._id, minStockThreshold: numVal },
      { onSuccess: () => onClose() },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Minimum Stock Threshold"
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5">
          <p className="text-sm font-bold text-gray-900">{product.name}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Current stock: <strong>{product.stock}</strong> unit
            {product.stock === 1 ? "" : "s"}
          </p>
        </div>

        <Input
          label="Minimum Stock Threshold"
          type="number"
          min={0}
          step={1}
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
          helperText="Low-stock alerts trigger whenever stock drops to or below this quantity."
          required
        />

        {willTriggerLowStock && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-2 text-xs text-amber-800">
            <Bell className="w-4 h-4 shrink-0" />
            <span>
              With threshold {numVal}, this product will immediately show a
              low-stock alert (current stock: {product.stock}).
            </span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!isValid} isLoading={isPending}>
            Save Threshold
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ============================================================================
 * 3. Inventory Movement Report Chart (Stock In vs Stock Out)
 * ============================================================================ */

interface MovementReportChartProps {
  timeline: MovementReportTimelinePoint[];
  isFetching?: boolean;
}

export const MovementReportChart: React.FC<MovementReportChartProps> = ({
  timeline,
  isFetching,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 240;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    ...timeline.flatMap((t) => [t.stockIn, t.stockOut]),
    4,
  );
  const yStep = Math.ceil(maxVal / 4);
  const yMax = yStep * 4;
  const yTicks = [0, yStep, yStep * 2, yStep * 3, yMax];

  const colW = timeline.length > 0 ? plotW / timeline.length : plotW;
  const pairBarW = Math.min(Math.max(colW * 0.34, 4), 16);
  const labelStep = timeline.length > 14 ? 4 : timeline.length > 8 ? 2 : 1;

  const hovered = hoveredIdx !== null ? timeline[hoveredIdx] : null;
  const hasAny = timeline.some((t) => t.stockIn > 0 || t.stockOut > 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Daily Stock In vs. Stock Out
            </h3>
            <p className="text-xs text-gray-500">
              Inventory units added and removed per day
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Stock In
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Stock Out
          </span>
        </div>
      </div>

      <div
        className={cn(
          "relative w-full transition-opacity",
          isFetching && "opacity-60",
        )}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-60 overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-400 text-[11px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {timeline.map((item, idx) => {
            const cx = padLeft + colW * idx + colW / 2;
            const isHovered = hoveredIdx === idx;
            const inH = (item.stockIn / yMax) * plotH;
            const outH = (item.stockOut / yMax) * plotH;
            const showLabel =
              idx % labelStep === 0 || idx === timeline.length - 1;

            return (
              <g
                key={item.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
              >
                <rect
                  x={padLeft + colW * idx}
                  y={padTop}
                  width={colW}
                  height={plotH}
                  rx={4}
                  fill={isHovered ? "#f8fafc" : "transparent"}
                />
                {/* Stock In bar */}
                <rect
                  x={cx - pairBarW - 1}
                  y={padTop + plotH - Math.max(inH, item.stockIn > 0 ? 3 : 0)}
                  width={pairBarW}
                  height={Math.max(inH, item.stockIn > 0 ? 3 : 0)}
                  rx={2}
                  fill="#10b981"
                  opacity={isHovered ? 1 : 0.88}
                />
                {/* Stock Out bar */}
                <rect
                  x={cx + 1}
                  y={padTop + plotH - Math.max(outH, item.stockOut > 0 ? 3 : 0)}
                  width={pairBarW}
                  height={Math.max(outH, item.stockOut > 0 ? 3 : 0)}
                  rx={2}
                  fill="#f43f5e"
                  opacity={isHovered ? 1 : 0.88}
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    className={cn(
                      "text-[10px]",
                      isHovered
                        ? "fill-gray-900 font-semibold"
                        : "fill-gray-400",
                    )}
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 bg-gray-900 text-white rounded-xl px-3.5 py-2 text-xs shadow-lg space-y-0.5"
            style={{
              left: `${Math.min(
                Math.max(
                  ((padLeft + colW * (hoveredIdx ?? 0) + colW / 2) / width) *
                    100,
                  10,
                ),
                74,
              )}%`,
            }}
          >
            <p className="font-semibold text-gray-200">{hovered.label}</p>
            <p className="text-emerald-300">Stock In: +{hovered.stockIn}</p>
            <p className="text-rose-300">Stock Out: -{hovered.stockOut}</p>
            <p className="text-gray-300">
              Net: {hovered.netChange >= 0 ? "+" : ""}
              {hovered.netChange}
            </p>
          </div>
        )}

        {!hasAny && (
          <p className="text-center text-xs text-gray-400 mt-2">
            No stock movements recorded in this date range yet.
          </p>
        )}
      </div>
    </div>
  );
};
