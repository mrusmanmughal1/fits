"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  ShoppingBag,
  UserPlus,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Calendar,
  Award,
  Layers,
  Package,
  Info,
} from "lucide-react";
import { Badge, Button, Loader } from "@/components/ui";
import {
  CustomerAcquisitionChart,
  MonthlyRevenueProfitChart,
} from "@/components/admin/ReportCharts";
import {
  useAdminReports,
  useExportReportsExcel,
} from "@/hooks/Reports/useReports";
import { exportReportsToPdf } from "@/lib/reportExportPdf";
import { cn } from "@/lib/utils";

function fmtDateInput(d: Date) {
  return d.toISOString().slice(0, 10);
}

function fmtMoney(val?: number) {
  return `$${Number(val ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminReportsPage() {
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return fmtDateInput(
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)),
    );
  });
  const [endDate, setEndDate] = useState(() => fmtDateInput(new Date()));
  const [activePreset, setActivePreset] = useState<string>("12m");

  const { data: report, isLoading, isError, isFetching, refetch } =
    useAdminReports({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });

  const { mutate: exportExcel, isPending: isExportingExcel } =
    useExportReportsExcel();

  const applyPreset = (preset: "30d" | "90d" | "12m" | "ytd") => {
    const now = new Date();
    const end = fmtDateInput(now);
    let start = end;

    if (preset === "30d") {
      start = fmtDateInput(new Date(now.getTime() - 29 * 86400000));
    } else if (preset === "90d") {
      start = fmtDateInput(new Date(now.getTime() - 89 * 86400000));
    } else if (preset === "12m") {
      start = fmtDateInput(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)),
      );
    } else if (preset === "ytd") {
      start = fmtDateInput(new Date(Date.UTC(now.getUTCFullYear(), 0, 1)));
    }

    setActivePreset(preset);
    setStartDate(start);
    setEndDate(end);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !report) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4 max-w-xl mx-auto mt-10">
        <h2 className="text-xl font-bold text-gray-900">
          Failed to load reports
        </h2>
        <p className="text-sm text-gray-500">
          Unable to generate analytics reports right now. Please try again.
        </p>
        <Button variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const {
    salesReport,
    profitReport,
    monthlyRevenue,
    bestSellingProducts,
    bestPerformingCategories,
    customerAcquisition,
  } = report;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Reports & Analytics
          </h1>
          <p className="text-gray-500 mt-1">
            Total sales, monthly revenue, product & category performance,
            customer acquisition, and profit margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
          <Button
            variant="outline"
            onClick={() =>
              exportExcel({
                startDate: startDate || undefined,
                endDate: endDate || undefined,
              })
            }
            disabled={isExportingExcel}
            className="flex items-center gap-2 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isExportingExcel ? "Exporting..." : "Export Excel"}
          </Button>
          <Button
            onClick={() => exportReportsToPdf(report)}
            className="flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Date Range Controls */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "30d", label: "Last 30 Days" },
              { id: "90d", label: "Last 90 Days" },
              { id: "ytd", label: "Year to Date" },
              { id: "12m", label: "Last 12 Months" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all",
                activePreset === p.id
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              aria-label="Report start date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setActivePreset("custom");
              }}
              className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700"
            />
            <span className="text-xs text-gray-400">to</span>
            <input
              type="date"
              aria-label="Report end date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setActivePreset("custom");
              }}
              className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700"
            />
          </div>
        </div>
      </div>

      {/* Total Sales & Profit KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Net Sales</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {fmtMoney(salesReport.netSales)}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Gross {fmtMoney(salesReport.grossSales)} · Discounts{" "}
                {fmtMoney(salesReport.totalDiscounts)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Gross Profit & Margin
              </p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">
                {fmtMoney(profitReport.grossProfit)}
              </p>
              <p className="text-xs text-gray-500 mt-2">
                Margin{" "}
                <strong className="text-emerald-700">
                  {profitReport.profitMarginPercent.toFixed(1)}%
                </strong>{" "}
                · COGS {fmtMoney(profitReport.totalCostOfGoods)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Orders</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {salesReport.totalOrders.toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                AOV {fmtMoney(salesReport.averageOrderValue)} ·{" "}
                {salesReport.totalUnitsSold.toLocaleString()} units sold
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Customer Acquisition
              </p>
              <p className="text-3xl font-bold text-indigo-600 mt-2">
                +{customerAcquisition.summary.newCustomersInPeriod.toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Total {customerAcquisition.summary.totalCustomers} · Repeat{" "}
                {customerAcquisition.summary.repeatCustomerRate.toFixed(1)}%
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Cost Price Tip Banner if no products have costPrice set */}
      {profitReport.totalProductsCount > 0 &&
        profitReport.productsWithCostCount === 0 && (
          <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 flex items-start gap-3 text-xs text-blue-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              None of your products have a <strong>Cost Price</strong> configured
              yet, so COGS is currently $0.00. Edit any product in{" "}
              <Link
                href="/admin/products"
                className="underline font-semibold hover:text-blue-950"
              >
                Products
              </Link>{" "}
              and set its unit Cost Price under <em>Inventory & Status</em> for
              exact profit margin calculations.
            </p>
          </div>
        )}

      {/* Charts Row: Monthly Revenue & Profit + Customer Acquisition */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <MonthlyRevenueProfitChart
            data={monthlyRevenue}
            isFetching={isFetching}
          />
        </div>
        <div className="xl:col-span-5">
          <CustomerAcquisitionChart
            data={customerAcquisition.timeline}
            isFetching={isFetching}
          />
        </div>
      </div>

      {/* Profit & Margin Breakdown Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Profit & Margin Report
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Financial waterfall from gross sales to net revenue and gross
              profit ({profitReport.productsWithCostCount}/
              {profitReport.totalProductsCount} products with cost price set)
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">
            Overall Margin: {profitReport.profitMarginPercent.toFixed(1)}%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Gross Revenue</p>
            <p className="text-lg font-bold text-gray-900 mt-1">
              {fmtMoney(profitReport.grossRevenue)}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Discounts</p>
            <p className="text-lg font-bold text-amber-600 mt-1">
              -{fmtMoney(profitReport.totalDiscounts)}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Refunds</p>
            <p className="text-lg font-bold text-rose-600 mt-1">
              -{fmtMoney(profitReport.totalRefunds)}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-4">
            <p className="text-xs text-blue-700 font-medium">Net Revenue</p>
            <p className="text-lg font-bold text-blue-900 mt-1">
              {fmtMoney(profitReport.netRevenue)}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Cost of Goods</p>
            <p className="text-lg font-bold text-gray-800 mt-1">
              -{fmtMoney(profitReport.totalCostOfGoods)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <p className="text-xs text-emerald-700 font-medium">Gross Profit</p>
            <p className="text-lg font-bold text-emerald-800 mt-1">
              {fmtMoney(profitReport.grossProfit)}
            </p>
          </div>
        </div>
      </div>

      {/* Best-Selling Products & Best-Performing Categories */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Best-Selling Products */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Best-Selling Products
                </h2>
                <p className="text-xs text-gray-500">
                  Top products by revenue, units sold, and profit margin
                </p>
              </div>
            </div>
          </div>

          {bestSellingProducts.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No product sales recorded in this date range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Units
                    </th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Revenue
                    </th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Profit
                    </th>
                    <th className="px-5 py-3 font-semibold text-right">
                      Margin
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {bestSellingProducts.map((p, idx) => (
                    <tr
                      key={p.productId || `${p.name}-${idx}`}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                            {p.image ? (
                              <img
                                src={p.image}
                                alt={p.name}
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
                            {p.productId ? (
                              <Link
                                href={`/admin/products/edit/${p.productId}`}
                                className="font-semibold text-gray-900 hover:text-primary truncate block max-w-[180px]"
                              >
                                {p.name}
                              </Link>
                            ) : (
                              <p className="font-semibold text-gray-900 truncate max-w-[180px]">
                                {p.name}
                              </p>
                            )}
                            <p className="text-xs text-gray-400">
                              {p.category} · {p.currentStock} in stock
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-gray-700">
                        {p.unitsSold}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-gray-900">
                        {fmtMoney(p.revenue)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-emerald-600">
                        {fmtMoney(p.profit)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                          {p.marginPercent.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Best-Performing Categories */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Best-Performing Categories
              </h2>
              <p className="text-xs text-gray-500">
                Category revenue share, units, and margins
              </p>
            </div>
          </div>

          {bestPerformingCategories.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No category sales recorded in this date range.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {bestPerformingCategories.map((cat) => (
                <div key={cat.category} className="p-4 px-6 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Badge variant="primary">{cat.category}</Badge>
                      <p className="text-xs text-gray-500 mt-1">
                        {cat.ordersCount} order
                        {cat.ordersCount === 1 ? "" : "s"} · {cat.unitsSold}{" "}
                        units sold
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-gray-900">
                        {fmtMoney(cat.revenue)}
                      </p>
                      <p className="text-xs text-emerald-600 font-medium">
                        Profit {fmtMoney(cat.profit)} ({cat.marginPercent}%)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{
                          width: `${Math.max(cat.revenueShare, 3)}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-gray-500 w-12 text-right">
                      {cat.revenueShare.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Monthly Revenue Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">
            Monthly Revenue & Financial Summary
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Month-by-month sales, cost of goods, profit, and margin table
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-3 font-semibold">Month</th>
                <th className="px-6 py-3 font-semibold text-right">Orders</th>
                <th className="px-6 py-3 font-semibold text-right">
                  Units Sold
                </th>
                <th className="px-6 py-3 font-semibold text-right">Revenue</th>
                <th className="px-6 py-3 font-semibold text-right">COGS</th>
                <th className="px-6 py-3 font-semibold text-right">Profit</th>
                <th className="px-6 py-3 font-semibold text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {monthlyRevenue.map((row) => (
                <tr
                  key={row.key}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-3.5 font-semibold text-gray-900">
                    {row.label}
                  </td>
                  <td className="px-6 py-3.5 text-right text-gray-600">
                    {row.orders}
                  </td>
                  <td className="px-6 py-3.5 text-right text-gray-600">
                    {row.unitsSold}
                  </td>
                  <td className="px-6 py-3.5 text-right font-bold text-gray-900">
                    {fmtMoney(row.revenue)}
                  </td>
                  <td className="px-6 py-3.5 text-right text-gray-500">
                    {fmtMoney(row.cost)}
                  </td>
                  <td className="px-6 py-3.5 text-right font-semibold text-emerald-600">
                    {fmtMoney(row.profit)}
                  </td>
                  <td className="px-6 py-3.5 text-right text-gray-700 font-medium">
                    {row.marginPercent.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
