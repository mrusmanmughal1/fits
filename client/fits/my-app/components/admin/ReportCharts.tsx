"use client";

import React, { useState } from "react";
import { TrendingUp, UserPlus } from "lucide-react";
import {
  CustomerAcquisitionPoint,
  MonthlyRevenuePoint,
} from "@/services/reports";
import { cn } from "@/lib/utils";

function formatMoney(v: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v || 0);
}

function formatCompact(v: number) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}k`;
  return `$${Math.round(v)}`;
}

/* ============================================================================
 * 1. Monthly Revenue & Profit Chart
 * ============================================================================ */

interface MonthlyRevenueProfitChartProps {
  data: MonthlyRevenuePoint[];
  isFetching?: boolean;
}

export const MonthlyRevenueProfitChart: React.FC<
  MonthlyRevenueProfitChartProps
> = ({ data, isFetching }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 260;
  const padLeft = 58;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    ...data.flatMap((d) => [d.revenue, Math.max(0, d.profit)]),
    100,
  );
  const step = Math.ceil(maxVal / 4);
  const yMax = step * 4;
  const yTicks = [0, step, step * 2, step * 3, yMax];

  const colW = data.length > 0 ? plotW / data.length : plotW;
  const barW = Math.min(Math.max(colW * 0.34, 6), 20);
  const labelStep = data.length > 14 ? 2 : 1;
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;
  const hasAny = data.some((d) => d.revenue > 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Monthly Revenue & Profit
            </h3>
            <p className="text-xs text-gray-500">
              Net revenue compared with gross profit per month
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" /> Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Profit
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
          className="w-full h-64 overflow-visible"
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
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-400 text-[11px]"
                >
                  {formatCompact(tick)}
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const cx = padLeft + colW * idx + colW / 2;
            const isHovered = hoveredIdx === idx;
            const revH = (item.revenue / yMax) * plotH;
            const profH = (Math.max(0, item.profit) / yMax) * plotH;
            const showLabel =
              idx % labelStep === 0 || idx === data.length - 1;

            return (
              <g
                key={item.key}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
              >
                <rect
                  x={padLeft + colW * idx}
                  y={padTop}
                  width={colW}
                  height={plotH}
                  rx={6}
                  fill={isHovered ? "#f8fafc" : "transparent"}
                />
                <rect
                  x={cx - barW - 1.5}
                  y={padTop + plotH - Math.max(revH, item.revenue > 0 ? 3 : 0)}
                  width={barW}
                  height={Math.max(revH, item.revenue > 0 ? 3 : 0)}
                  rx={3}
                  fill="#3b82f6"
                  opacity={isHovered ? 1 : 0.88}
                />
                <rect
                  x={cx + 1.5}
                  y={padTop + plotH - Math.max(profH, item.profit > 0 ? 3 : 0)}
                  width={barW}
                  height={Math.max(profH, item.profit > 0 ? 3 : 0)}
                  rx={3}
                  fill="#10b981"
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
            className="pointer-events-none absolute top-2 z-10 bg-gray-900 text-white rounded-xl px-3.5 py-2.5 text-xs shadow-lg space-y-0.5"
            style={{
              left: `${Math.min(
                Math.max(
                  ((padLeft + colW * (hoveredIdx ?? 0) + colW / 2) / width) *
                    100,
                  10,
                ),
                72,
              )}%`,
            }}
          >
            <p className="font-semibold text-gray-200">
              {hovered.label} · {hovered.orders} orders
            </p>
            <p className="text-blue-300">
              Revenue: {formatMoney(hovered.revenue)}
            </p>
            <p className="text-emerald-300">
              Profit: {formatMoney(hovered.profit)} ({hovered.marginPercent}%)
            </p>
            <p className="text-gray-400">COGS: {formatMoney(hovered.cost)}</p>
          </div>
        )}

        {!hasAny && (
          <p className="text-center text-xs text-gray-400 mt-2">
            No monthly revenue recorded in the selected date range yet.
          </p>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Customer Acquisition Chart
 * ============================================================================ */

interface CustomerAcquisitionChartProps {
  data: CustomerAcquisitionPoint[];
  isFetching?: boolean;
}

export const CustomerAcquisitionChart: React.FC<
  CustomerAcquisitionChartProps
> = ({ data, isFetching }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 240;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxNew = Math.max(...data.map((d) => d.newCustomers), 4);
  const step = Math.ceil(maxNew / 4);
  const yMax = step * 4;
  const yTicks = [0, step, step * 2, step * 3, yMax];

  const points = data.map((d, i) => {
    const x =
      data.length > 1
        ? padLeft + (i / (data.length - 1)) * plotW
        : padLeft + plotW / 2;
    const y = padTop + plotH - (d.newCustomers / yMax) * plotH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(padTop + plotH).toFixed(2)} L ${points[0].x.toFixed(2)} ${(padTop + plotH).toFixed(2)} Z`
      : "";

  const labelStep = data.length > 10 ? 2 : 1;
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const hasAny = data.some((d) => d.newCustomers > 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <UserPlus className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-gray-900">
            Customer Acquisition
          </h3>
          <p className="text-xs text-gray-500">
            New registered customers per month
          </p>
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
          className="w-full h-56 overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="custAcqGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
            </linearGradient>
          </defs>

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

          {points.length > 0 && (
            <>
              <path d={areaPath} fill="url(#custAcqGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#6366f1"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            const colW = data.length > 0 ? plotW / data.length : plotW;
            const showLabel =
              idx % labelStep === 0 || idx === points.length - 1;
            return (
              <g key={p.key}>
                <rect
                  x={p.x - colW / 2}
                  y={padTop}
                  width={colW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5 : 3.5}
                  fill={isHovered ? "#4f46e5" : "#ffffff"}
                  stroke="#6366f1"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
                {showLabel && (
                  <text
                    x={p.x}
                    y={height - 10}
                    textAnchor="middle"
                    className={cn(
                      "text-[10px] pointer-events-none",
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

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 bg-gray-900 text-white rounded-xl px-3 py-2 text-xs shadow-lg space-y-0.5"
            style={{
              left: `${Math.min(
                Math.max((hovered.x / width) * 100, 12),
                66,
              )}%`,
            }}
          >
            <p className="font-semibold text-gray-200">{hovered.label}</p>
            <p className="text-indigo-300">
              New Customers: +{hovered.newCustomers}
            </p>
            <p className="text-gray-300">
              Cumulative Total: {hovered.cumulativeCustomers}
            </p>
          </div>
        )}

        {!hasAny && (
          <p className="text-center text-xs text-gray-400 mt-2">
            No new customers registered in this period yet.
          </p>
        )}
      </div>
    </div>
  );
};
