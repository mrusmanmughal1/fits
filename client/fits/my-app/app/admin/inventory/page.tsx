"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Boxes,
  AlertTriangle,
  PackageX,
  DollarSign,
  Search,
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  Bell,
  History,
  BarChart3,
  Download,
  RefreshCw,
  Package,
  Calendar,
  X,
  CheckCircle2,
} from "lucide-react";
import { Badge, Button, Loader, Pagination } from "@/components/ui";
import {
  MovementReportChart,
  StockAdjustModal,
  StockTargetProduct,
  ThresholdModal,
} from "@/components/admin/InventoryComponents";
import {
  useAdminInventory,
  useExportInventoryReport,
  useInventoryReport,
  useStockMovements,
} from "@/hooks/Inventory/useInventory";
import {
  InventoryProduct,
  StockMovementType,
  StockStatus,
} from "@/services/inventory";
import { cn } from "@/lib/utils";

type InventoryTab = "stock" | "history" | "reports";

function getStockStatusBadge(status: StockStatus) {
  switch (status) {
    case "out_of_stock":
      return { label: "Out of Stock", classes: "bg-rose-100 text-rose-700" };
    case "low_stock":
      return { label: "Low Stock", classes: "bg-amber-100 text-amber-700" };
    case "in_stock":
    default:
      return { label: "In Stock", classes: "bg-emerald-100 text-emerald-700" };
  }
}

function getMovementBadge(type: StockMovementType) {
  switch (type) {
    case "in":
      return { label: "Stock In", classes: "bg-emerald-100 text-emerald-700" };
    case "out":
      return { label: "Stock Out", classes: "bg-rose-100 text-rose-700" };
    case "adjustment":
    default:
      return { label: "Adjustment", classes: "bg-blue-100 text-blue-700" };
  }
}

function formatDateInput(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function AdminInventoryPage() {
  const [activeTab, setActiveTab] = useState<InventoryTab>("stock");

  // Stock levels filters
  const [stockPage, setStockPage] = useState(1);
  const [stockSearch, setStockSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | StockStatus>("all");
  const [showAlertsBanner, setShowAlertsBanner] = useState(true);

  // Adjustment history filters
  const [historyPage, setHistoryPage] = useState(1);
  const [historySearch, setHistorySearch] = useState("");
  const [historyType, setHistoryType] = useState<"all" | StockMovementType>(
    "all",
  );
  const [historyStart, setHistoryStart] = useState("");
  const [historyEnd, setHistoryEnd] = useState("");

  // Movement report filters (default last 30 days)
  const [reportStart, setReportStart] = useState(() =>
    formatDateInput(new Date(Date.now() - 29 * 86400000)),
  );
  const [reportEnd, setReportEnd] = useState(() => formatDateInput(new Date()));

  // Modals
  const [adjustTarget, setAdjustTarget] = useState<{
    product: StockTargetProduct;
    type: StockMovementType;
  } | null>(null);
  const [thresholdTarget, setThresholdTarget] =
    useState<StockTargetProduct | null>(null);

  const {
    data: inventoryData,
    isLoading: isLoadingInventory,
    isFetching: isFetchingInventory,
    refetch: refetchInventory,
  } = useAdminInventory({
    page: stockPage,
    limit: 10,
    search: stockSearch.trim() || undefined,
    stockFilter,
  });

  const {
    data: movementsData,
    isLoading: isLoadingMovements,
    refetch: refetchMovements,
  } = useStockMovements({
    page: historyPage,
    limit: 15,
    type: historyType,
    search: historySearch.trim() || undefined,
    startDate: historyStart || undefined,
    endDate: historyEnd || undefined,
  });

  const {
    data: reportData,
    isLoading: isLoadingReport,
    isFetching: isFetchingReport,
    refetch: refetchReport,
  } = useInventoryReport({
    startDate: reportStart || undefined,
    endDate: reportEnd || undefined,
  });

  const { mutate: exportReportCsv, isPending: isExportingReport } =
    useExportInventoryReport();

  const summary = inventoryData?.summary;
  const products: InventoryProduct[] = inventoryData?.data || [];
  const totalProducts = inventoryData?.total || 0;
  const notifications = inventoryData?.lowStockNotifications || [];

  const movements = movementsData?.data || [];
  const totalMovements = movementsData?.total || 0;

  const openAdjust = (
    p: Pick<InventoryProduct, "_id" | "name" | "stock" | "minStockThreshold">,
    type: StockMovementType,
  ) => {
    setAdjustTarget({
      product: {
        _id: p._id,
        name: p.name,
        stock: p.stock,
        minStockThreshold: p.minStockThreshold,
      },
      type,
    });
  };

  const handleRefreshAll = () => {
    refetchInventory();
    refetchMovements();
    refetchReport();
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Inventory</h1>
          <p className="text-gray-500 mt-1">
            Monitor stock levels, low-stock alerts, stock in/out adjustments,
            and movement reports.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleRefreshAll}
            disabled={isFetchingInventory}
            className="flex items-center gap-2"
          >
            <RefreshCw
              className={cn("w-4 h-4", isFetchingInventory && "animate-spin")}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              exportReportCsv({
                startDate: reportStart || undefined,
                endDate: reportEnd || undefined,
              })
            }
            disabled={isExportingReport}
            className="flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            {isExportingReport ? "Exporting..." : "Export Report"}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Units in Stock
              </p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {(summary?.totalUnitsInStock ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Across {(summary?.totalProducts ?? 0).toLocaleString()} products
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Inventory Value
              </p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                $
                {(summary?.totalInventoryValue ?? 0).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                {summary?.healthyStockCount ?? 0} healthy stock items
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab("stock");
            setStockFilter("low_stock");
            setStockPage(1);
          }}
          className={cn(
            "text-left bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all",
            (summary?.lowStockCount ?? 0) > 0
              ? "border-amber-200"
              : "border-gray-100",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Low-Stock Alerts
              </p>
              <p className="text-3xl font-bold text-amber-600 mt-2">
                {(summary?.lowStockCount ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-2">
                At or below min threshold
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("stock");
            setStockFilter("out_of_stock");
            setStockPage(1);
          }}
          className={cn(
            "text-left bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all",
            (summary?.outOfStockCount ?? 0) > 0
              ? "border-rose-200"
              : "border-gray-100",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Out-of-Stock Products
              </p>
              <p className="text-3xl font-bold text-rose-600 mt-2">
                {(summary?.outOfStockCount ?? 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-2">
                Immediate restock needed
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-500 text-white flex items-center justify-center">
              <PackageX className="w-5 h-5" />
            </div>
          </div>
        </button>
      </div>

      {/* Low-Stock & Out-of-Stock Notifications Panel */}
      {showAlertsBanner && notifications.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-amber-950">
                  Low-Stock Notifications ({notifications.length})
                </h2>
                <p className="text-xs text-amber-800">
                  These products are out of stock or at/below their minimum
                  stock threshold.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAlertsBanner(false)}
              aria-label="Dismiss notifications"
              className="p-1.5 text-amber-700 hover:bg-amber-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {notifications.slice(0, 6).map((item) => (
              <div
                key={item._id}
                className="bg-white rounded-xl border border-amber-200/80 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">
                    {item.name}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 text-xs">
                    <span
                      className={cn(
                        "font-bold",
                        item.severity === "out_of_stock"
                          ? "text-rose-600"
                          : "text-amber-600",
                      )}
                    >
                      {item.stock <= 0 ? "Out of stock" : `${item.stock} left`}
                    </span>
                    <span className="text-gray-300">·</span>
                    <span className="text-gray-500">
                      Min: {item.minStockThreshold}
                    </span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openAdjust(item, "in")}
                  className="shrink-0 flex items-center gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                >
                  <ArrowDownCircle className="w-3.5 h-3.5" /> Stock In
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {[
          { id: "stock" as const, label: "Stock Levels", icon: Boxes },
          {
            id: "history" as const,
            label: "Adjustment History",
            icon: History,
          },
          {
            id: "reports" as const,
            label: "Movement Reports",
            icon: BarChart3,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all",
                active
                  ? "bg-primary text-white shadow-sm"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50",
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: STOCK LEVELS
         ===================================================================== */}
      {activeTab === "stock" && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-4 items-center justify-between">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search inventory by product name, slug, or category..."
                value={stockSearch}
                onChange={(e) => {
                  setStockSearch(e.target.value);
                  setStockPage(1);
                }}
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 w-full lg:w-auto">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "in_stock", label: "In Stock" },
                  { id: "low_stock", label: "Low Stock" },
                  { id: "out_of_stock", label: "Out of Stock" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStockFilter(opt.id);
                    setStockPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border",
                    stockFilter === opt.id
                      ? "bg-gray-900 text-white border-gray-900"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-4 font-semibold">Product</th>
                    <th className="px-6 py-4 font-semibold">Category</th>
                    <th className="px-6 py-4 font-semibold">Current Stock</th>
                    <th className="px-6 py-4 font-semibold">Min Threshold</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                    <th className="px-6 py-4 font-semibold text-right">
                      Stock Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoadingInventory ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-20">
                        <Loader size="md" />
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-14 text-center">
                        <CheckCircle2 className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                        <p className="font-semibold text-gray-900">
                          No matching products
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          Try clearing your search or switching the stock
                          filter.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => {
                      const badge = getStockStatusBadge(product.stockStatus);
                      const ratio =
                        product.minStockThreshold > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (product.stock /
                                  (product.minStockThreshold * 2)) *
                                  100,
                              ),
                            )
                          : product.stock > 0
                            ? 100
                            : 0;

                      return (
                        <tr
                          key={product._id}
                          className="hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-lg bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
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
                                <Link
                                  href={`/admin/products/edit/${product._id}`}
                                  className="font-bold text-sm text-gray-900 hover:text-primary transition-colors block truncate max-w-xs"
                                >
                                  {product.name}
                                </Link>
                                <p className="text-xs text-gray-400">
                                  ${(product.price ?? 0).toFixed(2)} / unit
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant="primary">{product.category}</Badge>
                          </td>
                          <td className="px-6 py-4">
                            <div className="w-32 space-y-1.5">
                              <div className="flex items-baseline justify-between">
                                <span className="text-base font-bold text-gray-900">
                                  {product.stock}
                                </span>
                                <span className="text-xs text-gray-400">
                                  units
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full",
                                    product.stockStatus === "out_of_stock"
                                      ? "bg-rose-500"
                                      : product.stockStatus === "low_stock"
                                        ? "bg-amber-500"
                                        : "bg-emerald-500",
                                  )}
                                  style={{ width: `${ratio}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setThresholdTarget({
                                  _id: product._id,
                                  name: product.name,
                                  stock: product.stock,
                                  minStockThreshold: product.minStockThreshold,
                                })
                              }
                              title="Edit minimum stock threshold"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 transition-colors"
                            >
                              <Bell className="w-3.5 h-3.5 text-gray-500" />
                              ≤ {product.minStockThreshold}
                            </button>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex px-2.5 py-1 rounded-full text-xs font-semibold",
                                badge.classes,
                              )}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openAdjust(product, "in")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                              >
                                <ArrowDownCircle className="w-3.5 h-3.5" /> In
                              </button>
                              <button
                                type="button"
                                disabled={product.stock <= 0}
                                onClick={() => openAdjust(product, "out")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5" /> Out
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openAdjust(product, "adjustment")
                                }
                                title="Set exact stock"
                                className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/5 transition-colors"
                              >
                                <SlidersHorizontal className="w-4 h-4" />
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

            {totalProducts > 10 && (
              <div className="p-6 border-t border-gray-100 bg-gray-50/30">
                <Pagination
                  currentPage={stockPage}
                  totalItems={totalProducts}
                  pageSize={10}
                  onPageChange={setStockPage}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: STOCK ADJUSTMENT HISTORY
         ===================================================================== */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Search History
              </label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Product name, reason, or reference..."
                  value={historySearch}
                  onChange={(e) => {
                    setHistorySearch(e.target.value);
                    setHistoryPage(1);
                  }}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Movement Type
              </label>
              <select
                value={historyType}
                onChange={(e) => {
                  setHistoryType(e.target.value as "all" | StockMovementType);
                  setHistoryPage(1);
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <option value="all">All Movements</option>
                <option value="in">Stock In</option>
                <option value="out">Stock Out</option>
                <option value="adjustment">Direct Adjustment</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> From
              </label>
              <input
                type="date"
                value={historyStart}
                onChange={(e) => {
                  setHistoryStart(e.target.value);
                  setHistoryPage(1);
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-gray-500 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> To
              </label>
              <input
                type="date"
                value={historyEnd}
                onChange={(e) => {
                  setHistoryEnd(e.target.value);
                  setHistoryPage(1);
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-4 font-semibold">Date</th>
                    <th className="px-6 py-4 font-semibold">Product</th>
                    <th className="px-6 py-4 font-semibold">Type</th>
                    <th className="px-6 py-4 font-semibold">Change</th>
                    <th className="px-6 py-4 font-semibold">Stock Level</th>
                    <th className="px-6 py-4 font-semibold">
                      Reason / Reference
                    </th>
                    <th className="px-6 py-4 font-semibold">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoadingMovements ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-20">
                        <Loader size="md" />
                      </td>
                    </tr>
                  ) : movements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-14 text-center">
                        <History className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                        <p className="font-semibold text-gray-900">
                          No stock adjustments recorded yet
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          Stock in, stock out, and order movements will appear
                          here automatically.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    movements.map((m) => {
                      const badge = getMovementBadge(m.type);
                      const actor = m.performedBy
                        ? [m.performedBy.firstname, m.performedBy.lastname]
                            .filter(Boolean)
                            .join(" ") || m.performedBy.email
                        : "System";

                      return (
                        <tr
                          key={m._id}
                          className="hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                            <div>
                              {new Date(m.createdAt).toLocaleDateString()}
                            </div>
                            <div className="text-gray-400">
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm font-semibold text-gray-900 truncate max-w-[200px]">
                              {m.product?.name || "Deleted Product"}
                            </p>
                            {m.product?.category && (
                              <p className="text-xs text-gray-400">
                                {m.product.category}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold",
                                badge.classes,
                              )}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={cn(
                                "text-sm font-bold",
                                m.delta > 0
                                  ? "text-emerald-600"
                                  : m.delta < 0
                                    ? "text-rose-600"
                                    : "text-gray-600",
                              )}
                            >
                              {m.delta > 0 ? `+${m.delta}` : m.delta}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600">
                            {m.previousStock} →{" "}
                            <strong className="text-gray-900">
                              {m.newStock}
                            </strong>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm text-gray-800 max-w-xs">
                              {m.reason}
                            </p>
                            {m.reference && (
                              <p className="text-xs text-gray-400 font-mono mt-0.5">
                                Ref: {m.reference}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                            {actor}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalMovements > 15 && (
              <div className="p-6 border-t border-gray-100 bg-gray-50/30">
                <Pagination
                  currentPage={historyPage}
                  totalItems={totalMovements}
                  pageSize={15}
                  onPageChange={setHistoryPage}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: INVENTORY MOVEMENT REPORTS
         ===================================================================== */}
      {activeTab === "reports" && (
        <div className="space-y-6">
          {/* Date Range Filter */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={reportStart}
                  onChange={(e) => setReportStart(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={reportEnd}
                  onChange={(e) => setReportEnd(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700"
                />
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() =>
                exportReportCsv({
                  startDate: reportStart || undefined,
                  endDate: reportEnd || undefined,
                })
              }
              disabled={isExportingReport}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export CSV Report
            </Button>
          </div>

          {isLoadingReport ? (
            <div className="py-16">
              <Loader size="md" />
            </div>
          ) : (
            <>
              {/* Report Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <p className="text-xs font-medium text-gray-500">
                    Total Stock In
                  </p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">
                    +{(reportData?.summary.totalStockIn ?? 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {reportData?.summary.stockInEvents ?? 0} stock-in event(s)
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <p className="text-xs font-medium text-gray-500">
                    Total Stock Out
                  </p>
                  <p className="text-2xl font-bold text-rose-600 mt-1">
                    -{(reportData?.summary.totalStockOut ?? 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {reportData?.summary.stockOutEvents ?? 0} stock-out event(s)
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <p className="text-xs font-medium text-gray-500">
                    Net Inventory Change
                  </p>
                  <p
                    className={cn(
                      "text-2xl font-bold mt-1",
                      (reportData?.summary.netMovement ?? 0) >= 0
                        ? "text-emerald-600"
                        : "text-rose-600",
                    )}
                  >
                    {(reportData?.summary.netMovement ?? 0) >= 0 ? "+" : ""}
                    {(reportData?.summary.netMovement ?? 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Selected date range
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <p className="text-xs font-medium text-gray-500">
                    Total Movements
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {(reportData?.summary.movementsCount ?? 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {reportData?.summary.adjustmentEvents ?? 0} direct
                    adjustment(s)
                  </p>
                </div>
              </div>

              {/* Daily Stock In vs Stock Out Chart */}
              <MovementReportChart
                timeline={reportData?.timeline ?? []}
                isFetching={isFetchingReport}
              />

              {/* Top Moved Products Breakdown */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                  <h3 className="text-base font-bold text-gray-900">
                    Product Movement Breakdown
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Products with the highest inventory movement volume in the
                    selected range
                  </p>
                </div>
                {(reportData?.byProduct ?? []).length === 0 ? (
                  <div className="p-12 text-center text-sm text-gray-500">
                    No product movements found in this date range.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                          <th className="px-6 py-3 font-semibold">Product</th>
                          <th className="px-6 py-3 font-semibold">Category</th>
                          <th className="px-6 py-3 font-semibold">Stock In</th>
                          <th className="px-6 py-3 font-semibold">Stock Out</th>
                          <th className="px-6 py-3 font-semibold">Net</th>
                          <th className="px-6 py-3 font-semibold">Current</th>
                          <th className="px-6 py-3 font-semibold">Events</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-sm">
                        {reportData!.byProduct.map((row) => (
                          <tr
                            key={row.productId}
                            className="hover:bg-gray-50 transition-colors"
                          >
                            <td className="px-6 py-4 font-semibold text-gray-900">
                              {row.name}
                            </td>
                            <td className="px-6 py-4 text-gray-500">
                              {row.category}
                            </td>
                            <td className="px-6 py-4 font-semibold text-emerald-600">
                              +{row.stockIn}
                            </td>
                            <td className="px-6 py-4 font-semibold text-rose-600">
                              -{row.stockOut}
                            </td>
                            <td
                              className={cn(
                                "px-6 py-4 font-bold",
                                row.netChange >= 0
                                  ? "text-emerald-700"
                                  : "text-rose-700",
                              )}
                            >
                              {row.netChange >= 0 ? "+" : ""}
                              {row.netChange}
                            </td>
                            <td className="px-6 py-4 text-gray-900 font-medium">
                              {row.currentStock}{" "}
                              <span className="text-xs text-gray-400">
                                (min {row.minStockThreshold})
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-500">
                              {row.movementsCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Modals */}
      <StockAdjustModal
        key={
          adjustTarget
            ? `${adjustTarget.product._id}-${adjustTarget.type}-${adjustTarget.product.stock}`
            : "closed-adjust"
        }
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        product={adjustTarget?.product || null}
        initialType={adjustTarget?.type || "in"}
      />

      <ThresholdModal
        key={
          thresholdTarget
            ? `${thresholdTarget._id}-${thresholdTarget.minStockThreshold}`
            : "closed-threshold"
        }
        isOpen={Boolean(thresholdTarget)}
        onClose={() => setThresholdTarget(null)}
        product={thresholdTarget}
      />
    </div>
  );
}
