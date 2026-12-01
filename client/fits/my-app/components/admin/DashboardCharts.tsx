"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  BarChart3,
  PieChart,
  Award,
  Package,
  ArrowUpRight,
} from "lucide-react";
import {
  RevenuePeriod,
  RevenuePoint,
  OrdersTimelinePoint,
  OrdersByStatusPoint,
  CategorySalesPoint,
  TopSellingProduct,
} from "@/services/dashboard";
import { cn } from "@/lib/utils";

const PERIOD_OPTIONS: { value: RevenuePeriod; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const CATEGORY_COLORS = [
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#06b6d4", // cyan
  "#f97316", // orange
];

const STATUS_META: Record<
  OrdersByStatusPoint["status"],
  { dot: string; badge: string }
> = {
  Pending: { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-700" },
  Processing: { dot: "bg-blue-500", badge: "bg-blue-50 text-blue-700" },
  Shipped: { dot: "bg-indigo-500", badge: "bg-indigo-50 text-indigo-700" },
  Delivered: { dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700" },
  Cancelled: { dot: "bg-rose-500", badge: "bg-rose-50 text-rose-700" },
  Refunded: { dot: "bg-purple-500", badge: "bg-purple-50 text-purple-700" },
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function formatCompactCurrency(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${Math.round(value)}`;
}

function buildNiceTicks(maxVal: number, count = 4): { max: number; ticks: number[] } {
  if (maxVal <= 0) {
    return { max: 100, ticks: [0, 25, 50, 75, 100] };
  }
  const rawStep = maxVal / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;
  let niceStep = magnitude;
  if (residual > 5) niceStep = 10 * magnitude;
  else if (residual > 2) niceStep = 5 * magnitude;
  else if (residual > 1) niceStep = 2 * magnitude;

  const niceMax = Math.ceil(maxVal / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push((niceMax / count) * i);
  }
  return { max: niceMax, ticks };
}

/* ============================================================================
 * 1. Revenue Overview Chart (Daily / Weekly / Monthly / Yearly)
 * ============================================================================ */

interface RevenueOverviewChartProps {
  data: RevenuePoint[];
  period: RevenuePeriod;
  onPeriodChange: (period: RevenuePeriod) => void;
  periodRevenue: number;
  periodOrders: number;
  isFetching?: boolean;
}

export const RevenueOverviewChart: React.FC<RevenueOverviewChartProps> = ({
  data,
  period,
  onPeriodChange,
  periodRevenue,
  periodOrders,
  isFetching,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 680;
  const height = 260;
  const padLeft = 58;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRev = Math.max(...data.map((d) => d.revenue), 0);
  const { max: yMax, ticks: yTicks } = buildNiceTicks(maxRev, 4);
  const hasRevenue = maxRev > 0;

  const points = data.map((d, i) => {
    const x =
      data.length > 1
        ? padLeft + (i / (data.length - 1)) * plotW
        : padLeft + plotW / 2;
    const y = padTop + plotH - (d.revenue / yMax) * plotH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(padTop + plotH).toFixed(2)} L ${points[0].x.toFixed(2)} ${(padTop + plotH).toFixed(2)} Z`
      : "";

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const avgOrderValue = periodOrders > 0 ? periodRevenue / periodOrders : 0;

  const labelStep = data.length > 10 ? 2 : 1;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              Revenue Overview
            </h2>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-2">
            <span className="text-2xl font-bold text-gray-900">
              {formatCurrency(periodRevenue)}
            </span>
            <span className="text-xs text-gray-500">
              {periodOrders.toLocaleString()} order
              {periodOrders === 1 ? "" : "s"} · Avg{" "}
              {formatCurrency(avgOrderValue)}
            </span>
          </div>
        </div>

        {/* Period Switcher */}
        <div
          className="inline-flex rounded-xl bg-gray-100 p-1 self-start sm:self-auto"
          role="tablist"
          aria-label="Revenue period"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={period === opt.value}
              onClick={() => onPeriodChange(opt.value)}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all",
                period === opt.value
                  ? "bg-white text-primary shadow-sm"
                  : "text-gray-600 hover:text-gray-900",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Area Chart */}
      <div
        className={cn(
          "relative w-full transition-opacity",
          isFetching && "opacity-60",
        )}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-64 overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines + Y Labels */}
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
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-400 text-[11px]"
                >
                  {formatCompactCurrency(tick)}
                </text>
              </g>
            );
          })}

          {/* Area & Line */}
          {points.length > 0 && (
            <>
              <path d={areaPath} fill="url(#revenueAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#3b82f6"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Active vertical guide */}
          {hovered && (
            <line
              x1={hovered.x}
              y1={padTop}
              x2={hovered.x}
              y2={padTop + plotH}
              stroke="#93c5fd"
              strokeDasharray="3 3"
              strokeWidth={1.5}
            />
          )}

          {/* Data Points & Hover Hit Areas */}
          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            const colWidth = data.length > 0 ? plotW / data.length : plotW;
            const showLabel =
              idx % labelStep === 0 || idx === points.length - 1;
            return (
              <g key={p.key}>
                <rect
                  x={p.x - colWidth / 2}
                  y={padTop}
                  width={colWidth}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill={isHovered ? "#2563eb" : "#ffffff"}
                  stroke="#3b82f6"
                  strokeWidth={isHovered ? 3 : 2}
                  className="transition-all pointer-events-none"
                />
                {showLabel && (
                  <text
                    x={p.x}
                    y={height - 10}
                    textAnchor="middle"
                    className={cn(
                      "text-[11px] pointer-events-none",
                      isHovered
                        ? "fill-gray-900 font-semibold"
                        : "fill-gray-400",
                    )}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 bg-gray-900 text-white rounded-xl px-3.5 py-2.5 text-xs shadow-lg"
            style={{
              left: `${Math.min(
                Math.max((hovered.x / width) * 100, 12),
                74,
              )}%`,
            }}
          >
            <p className="font-semibold text-gray-200">{hovered.label}</p>
            <p className="text-sm font-bold text-white mt-0.5">
              {formatCurrency(hovered.revenue)}
            </p>
            <p className="text-gray-300 mt-0.5">
              {hovered.orders} order{hovered.orders === 1 ? "" : "s"}
            </p>
          </div>
        )}

        {!hasRevenue && (
          <div className="mt-2 text-center text-xs text-gray-400">
            No revenue recorded in this {period} window yet.
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Orders Overview Chart (Stacked Bars + Status Breakdown)
 * ============================================================================ */

interface OrdersOverviewChartProps {
  timeline: OrdersTimelinePoint[];
  byStatus: OrdersByStatusPoint[];
  period: RevenuePeriod;
  periodOrders: number;
  isFetching?: boolean;
}

export const OrdersOverviewChart: React.FC<OrdersOverviewChartProps> = ({
  timeline,
  byStatus,
  period,
  periodOrders,
  isFetching,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 220;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxOrders = Math.max(...timeline.map((t) => t.orders), 0);
  const { max: yMax, ticks: yTicks } = buildNiceTicks(
    Math.max(maxOrders, 4),
    4,
  );
  const hasOrders = maxOrders > 0;

  const colW = timeline.length > 0 ? plotW / timeline.length : plotW;
  const barW = Math.min(Math.max(colW * 0.56, 10), 34);
  const labelStep = timeline.length > 10 ? 2 : 1;

  const hovered = hoveredIdx !== null ? timeline[hoveredIdx] : null;
  const totalAllStatuses = byStatus.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Orders Overview
              </h2>
              <p className="text-xs text-gray-500">
                {periodOrders.toLocaleString()} order
                {periodOrders === 1 ? "" : "s"} ({period})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Delivered
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
              Cancelled
            </span>
          </div>
        </div>

        {/* SVG Stacked Bar Chart */}
        <div
          className={cn(
            "relative w-full transition-opacity",
            isFetching && "opacity-60",
          )}
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-52 overflow-visible"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Gridlines */}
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
                    {Math.round(tick)}
                  </text>
                </g>
              );
            })}

            {/* Stacked Bars */}
            {timeline.map((item, idx) => {
              const cx = padLeft + colW * idx + colW / 2;
              const x = cx - barW / 2;
              const isHovered = hoveredIdx === idx;

              const completedH = (item.completedOrders / yMax) * plotH;
              const pendingH = (item.pendingOrders / yMax) * plotH;
              const cancelledH = (item.cancelledOrders / yMax) * plotH;

              const yCompleted = padTop + plotH - completedH;
              const yPending = yCompleted - pendingH;
              const yCancelled = yPending - cancelledH;
              const showLabel =
                idx % labelStep === 0 || idx === timeline.length - 1;

              return (
                <g
                  key={item.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                >
                  {/* Hover column highlight */}
                  <rect
                    x={padLeft + colW * idx}
                    y={padTop}
                    width={colW}
                    height={plotH}
                    rx={6}
                    fill={isHovered ? "#f8fafc" : "transparent"}
                  />

                  {/* Baseline stub when 0 */}
                  {item.orders === 0 ? (
                    <rect
                      x={x}
                      y={padTop + plotH - 3}
                      width={barW}
                      height={3}
                      rx={1.5}
                      fill="#e2e8f0"
                    />
                  ) : (
                    <>
                      {completedH > 0 && (
                        <rect
                          x={x}
                          y={yCompleted}
                          width={barW}
                          height={completedH}
                          rx={2}
                          fill="#10b981"
                          opacity={isHovered ? 1 : 0.9}
                        />
                      )}
                      {pendingH > 0 && (
                        <rect
                          x={x}
                          y={yPending}
                          width={barW}
                          height={pendingH}
                          rx={2}
                          fill="#fbbf24"
                          opacity={isHovered ? 1 : 0.9}
                        />
                      )}
                      {cancelledH > 0 && (
                        <rect
                          x={x}
                          y={yCancelled}
                          width={barW}
                          height={cancelledH}
                          rx={2}
                          fill="#fb7185"
                          opacity={isHovered ? 1 : 0.9}
                        />
                      )}
                    </>
                  )}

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
              className="pointer-events-none absolute top-1 z-10 bg-gray-900 text-white rounded-xl px-3 py-2 text-xs shadow-lg space-y-0.5"
              style={{
                left: `${Math.min(
                  Math.max(
                    ((padLeft + colW * (hoveredIdx ?? 0) + colW / 2) / width) *
                      100,
                    12,
                  ),
                  66,
                )}%`,
              }}
            >
              <p className="font-semibold text-gray-200">
                {hovered.label} · {hovered.orders} total
              </p>
              <p className="text-emerald-300">
                Delivered: {hovered.completedOrders}
              </p>
              <p className="text-amber-300">Active: {hovered.pendingOrders}</p>
              <p className="text-rose-300">
                Cancelled: {hovered.cancelledOrders}
              </p>
            </div>
          )}

          {!hasOrders && (
            <div className="text-center text-xs text-gray-400 mt-1">
              No orders placed in this {period} window yet.
            </div>
          )}
        </div>
      </div>

      {/* All-Time Status Breakdown */}
      <div className="mt-5 pt-4 border-t border-gray-100">
        <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
          <span className="font-medium text-gray-700">
            All-Time Status Breakdown
          </span>
          <span>{totalAllStatuses.toLocaleString()} total</span>
        </div>

        {/* Proportional Bar */}
        <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden flex mb-3">
          {totalAllStatuses > 0 &&
            byStatus.map((item) => {
              if (item.count === 0) return null;
              const pct = (item.count / totalAllStatuses) * 100;
              return (
                <div
                  key={item.status}
                  className={cn("h-full", STATUS_META[item.status].dot)}
                  style={{ width: `${pct}%` }}
                  title={`${item.status}: ${item.count}`}
                />
              );
            })}
        </div>

        <div className="flex flex-wrap gap-2">
          {byStatus.map((item) => (
            <span
              key={item.status}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium",
                STATUS_META[item.status].badge,
              )}
            >
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  STATUS_META[item.status].dot,
                )}
              />
              {item.status}: <strong className="font-bold">{item.count}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Sales by Category Chart (Interactive SVG Donut + Ranked Legend)
 * ============================================================================ */

interface SalesByCategoryChartProps {
  data: CategorySalesPoint[];
}

export const SalesByCategoryChart: React.FC<SalesByCategoryChartProps> = ({
  data,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
  const totalUnits = data.reduce((sum, item) => sum + item.unitsSold, 0);

  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = data.reduce<
    Array<
      CategorySalesPoint & {
        color: string;
        pct: number;
        dashLength: number;
        dashOffset: number;
      }
    >
  >((acc, item, idx) => {
    const prevOffset =
      acc.length > 0
        ? acc[acc.length - 1].dashOffset + acc[acc.length - 1].dashLength
        : 0;
    const pct = totalRevenue > 0 ? item.revenue / totalRevenue : 0;
    const dashLength = pct * circumference;
    acc.push({
      ...item,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      pct,
      dashLength,
      dashOffset: prevOffset,
    });
    return acc;
  }, []);

  const activeSegment = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Sales by Category
            </h2>
            <p className="text-xs text-gray-500">
              Revenue share across product categories
            </p>
          </div>
        </div>
        {totalUnits > 0 && (
          <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2.5 py-1 rounded-lg">
            {totalUnits.toLocaleString()} units sold
          </span>
        )}
      </div>

      {data.length === 0 || totalRevenue === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-2">
          <div className="w-24 h-24 rounded-full border-[14px] border-gray-100 flex items-center justify-center">
            <PieChart className="w-6 h-6 text-gray-300" />
          </div>
          <p className="font-medium text-gray-900 pt-2">
            No category sales yet
          </p>
          <p className="text-xs text-gray-500 max-w-xs">
            Category revenue breakdown will populate automatically as orders are
            placed.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-6 items-center flex-1">
          {/* Donut SVG */}
          <div className="sm:col-span-2 flex items-center justify-center">
            <div className="relative w-48 h-48">
              <svg
                viewBox={`0 0 ${size} ${size}`}
                className="w-full h-full -rotate-90"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth={strokeWidth}
                />
                {segments.map((seg, idx) => {
                  const isHovered = hoveredIdx === idx;
                  const dimmed = hoveredIdx !== null && !isHovered;
                  return (
                    <circle
                      key={seg.category}
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={`${segments.length > 1 ? Math.max(seg.dashLength - 2, 0) : seg.dashLength} ${circumference}`}
                      strokeDashoffset={-seg.dashOffset}
                      className="cursor-pointer transition-all duration-200"
                      opacity={dimmed ? 0.35 : 1}
                      onMouseEnter={() => setHoveredIdx(idx)}
                    />
                  );
                })}
              </svg>

              {/* Center Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                <span className="text-[11px] font-medium text-gray-400 truncate max-w-full">
                  {activeSegment ? activeSegment.category : "Total Sales"}
                </span>
                <span className="text-base font-bold text-gray-900 mt-0.5">
                  {formatCompactCurrency(
                    activeSegment ? activeSegment.revenue : totalRevenue,
                  )}
                </span>
                {activeSegment && (
                  <span className="text-[11px] font-semibold text-primary">
                    {(activeSegment.pct * 100).toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ranked Legend */}
          <div className="sm:col-span-3 space-y-2.5">
            {segments.map((seg, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={seg.category}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3 py-2 rounded-xl transition-colors cursor-pointer",
                    isHovered ? "bg-gray-50" : "hover:bg-gray-50/70",
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {seg.category}
                      </p>
                      <p className="text-xs text-gray-400">
                        {seg.unitsSold} unit{seg.unitsSold === 1 ? "" : "s"} ·{" "}
                        {seg.ordersCount} order
                        {seg.ordersCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gray-900">
                      {formatCurrency(seg.revenue)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(seg.pct * 100).toFixed(1)}%
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 4. Top-Selling Products Chart (Ranked Horizontal Bars)
 * ============================================================================ */

interface TopSellingProductsChartProps {
  data: TopSellingProduct[];
}

export const TopSellingProductsChart: React.FC<
  TopSellingProductsChartProps
> = ({ data }) => {
  const maxUnits = Math.max(...data.map((p) => p.unitsSold), 1);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Top-Selling Products
            </h2>
            <p className="text-xs text-gray-500">
              Best performers ranked by units sold
            </p>
          </div>
        </div>
        <Link
          href="/admin/products"
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
        >
          Catalog <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
            <Award className="w-7 h-7 text-gray-300" />
          </div>
          <p className="font-medium text-gray-900 pt-1">
            No top-selling products yet
          </p>
          <p className="text-xs text-gray-500 max-w-xs">
            Your highest-volume products will be ranked here once customers
            complete orders.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.map((product, index) => {
            const widthPct = Math.max((product.unitsSold / maxUnits) * 100, 6);
            return (
              <div
                key={product.productId || `${product.name}-${index}`}
                className="space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0",
                        index === 0
                          ? "bg-amber-100 text-amber-700"
                          : index === 1
                            ? "bg-gray-200 text-gray-700"
                            : index === 2
                              ? "bg-orange-100 text-orange-700"
                              : "bg-gray-100 text-gray-500",
                      )}
                    >
                      {index + 1}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            e.currentTarget.src =
                              "https://placehold.co/80x80?text=P";
                          }}
                        />
                      ) : (
                        <Package className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      {product.productId ? (
                        <Link
                          href={`/admin/products/edit/${product.productId}`}
                          className="text-sm font-semibold text-gray-900 hover:text-primary transition-colors truncate block"
                        >
                          {product.name}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {product.name}
                        </p>
                      )}
                      <p className="text-xs text-gray-400 truncate">
                        {product.category}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gray-900">
                      {formatCurrency(product.revenue)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {product.unitsSold.toLocaleString()} sold
                    </p>
                  </div>
                </div>

                {/* Horizontal Progress Bar */}
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
