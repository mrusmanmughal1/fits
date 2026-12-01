"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Upload,
  Download,
  SlidersHorizontal,
  Package,
  X,
  FileSpreadsheet,
  ChevronDown,
} from "lucide-react";
import {
  Button,
  Badge,
  Pagination,
  DeleteConfirmModal,
  Loader,
} from "@/components/ui";
import {
  BulkImportModal,
  BulkUpdateModal,
} from "@/components/admin/BulkProductModals";
import {
  useProducts,
  useDeleteProduct,
  useExportProducts,
  useBulkUpdateProducts,
} from "@/hooks/Products/useProducts";
import { ProductStatus } from "@/services/products";
import { Product } from "@/types";
import { cn } from "@/lib/utils";

function normalizeDisplayStatus(status?: Product["status"]): ProductStatus {
  if (!status || status === "Active") return "Published";
  return status;
}

function getStatusBadgeClasses(status: ProductStatus) {
  switch (status) {
    case "Published":
      return "bg-emerald-100 text-emerald-700";
    case "Draft":
      return "bg-amber-100 text-amber-700";
    case "Archived":
      return "bg-gray-200 text-gray-700";
  }
}

export default function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkUpdateOpen, setIsBulkUpdateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

  const { data, isLoading } = useProducts({
    page,
    limit: 10,
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const { mutate: deleteProduct, isPending: isDeleting } = useDeleteProduct();
  const { mutate: exportProducts, isPending: isExporting } = useExportProducts();
  const { mutate: quickBulkStatus, isPending: isUpdatingStatus } =
    useBulkUpdateProducts();

  const products: Product[] = data?.data || [];
  const total = data?.total || 0;

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p._id)),
    [products, selectedIds],
  );

  const allOnPageSelected =
    products.length > 0 && products.every((p) => selectedIds.includes(p._id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !products.some((p) => p._id === id)),
      );
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...products.map((p) => p._id)])),
      );
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDelete = (id: string) => {
    setDeleteId(id);
  };

  const confirmDelete = () => {
    if (deleteId) {
      deleteProduct(deleteId, {
        onSuccess: () => {
          setSelectedIds((prev) => prev.filter((id) => id !== deleteId));
          setDeleteId(null);
        },
      });
    }
  };

  const handleExport = (format: "csv" | "excel") => {
    setIsExportMenuOpen(false);
    exportProducts({
      format,
      query: {
        search: search || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      },
    });
  };

  const handleQuickStatusChange = (nextStatus: ProductStatus) => {
    if (selectedIds.length === 0) return;
    quickBulkStatus(
      { ids: selectedIds, status: nextStatus },
      {
        onSuccess: () => setSelectedIds([]),
      },
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-500 mt-1">
            Manage catalog inventory, SEO metadata, statuses, and bulk updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            className="flex items-center gap-2"
          >
            <Upload className="w-4 h-4" /> Import
          </Button>

          {/* Export Dropdown */}
          <div className="relative">
            <Button
              variant="outline"
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              disabled={isExporting}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {isExporting ? "Exporting..." : "Export"}
              <ChevronDown className="w-4 h-4" />
            </Button>

            {isExportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setIsExportMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-20">
                  <button
                    type="button"
                    onClick={() => handleExport("csv")}
                    className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Export as CSV (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport("excel")}
                    className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                    Export as Excel (.xls)
                  </button>
                </div>
              </>
            )}
          </div>

          <Link href="/admin/products/new">
            <Button className="flex items-center gap-2">
              <Plus className="w-5 h-5" /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search products by name, slug, or category..."
            className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-primary/20 transition-all"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
            setSelectedIds([]);
          }}
          className="w-full md:w-48 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="Published">Published</option>
          <option value="Draft">Draft</option>
          <option value="Archived">Archived</option>
        </select>
      </div>

      {/* Bulk Actions Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-primary text-white text-xs font-bold">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-medium text-gray-500 hover:text-gray-900 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => setIsBulkUpdateOpen(true)}
              className="flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-4 h-4" /> Bulk Update Price & Stock
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => handleQuickStatusChange("Published")}
            >
              Publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => handleQuickStatusChange("Draft")}
            >
              Move to Draft
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => handleQuickStatusChange("Archived")}
            >
              Archive
            </Button>
          </div>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="pl-6 pr-2 py-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all products on this page"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                  />
                </th>
                <th className="px-4 py-4 font-semibold">Product</th>
                <th className="px-6 py-4 font-semibold">Category</th>
                <th className="px-6 py-4 font-semibold">Price</th>
                <th className="px-6 py-4 font-semibold">Stock</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20">
                    <Loader size="md" />
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    No products found. Start by adding or importing products!
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const isSelected = selectedIds.includes(product._id);
                  const displayStatus = normalizeDisplayStatus(product.status);
                  const stockQty = product.stock ?? 0;

                  return (
                    <tr
                      key={product._id}
                      className={cn(
                        "hover:bg-gray-50 transition-colors group",
                        isSelected && "bg-primary/[0.03]",
                      )}
                    >
                      <td className="pl-6 pr-2 py-4">
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(product._id)}
                          className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-lg bg-gray-100 overflow-hidden border border-gray-100 shrink-0 flex items-center justify-center">
                            {product.images?.[0] ? (
                              <img
                                src={product.images[0]}
                                alt={product.name.slice(0, 20)}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  e.currentTarget.src =
                                    "https://placehold.co/100x100?text=P";
                                }}
                              />
                            ) : (
                              <Package className="w-5 h-5 text-gray-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 group-hover:text-primary transition-colors truncate max-w-xs">
                              {product.name}
                            </p>
                            {product.slug && (
                              <p className="text-xs text-gray-400 truncate max-w-xs">
                                /{product.slug}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="primary">{product.category}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-bold text-gray-900">
                          ${(product.price ?? 0).toFixed(2)}
                        </div>
                        {product.discountPrice !== undefined &&
                          product.discountPrice > 0 && (
                            <div className="text-xs text-emerald-600 font-medium">
                              Sale: ${product.discountPrice.toFixed(2)}
                            </div>
                          )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "text-sm font-medium",
                            stockQty <= 0
                              ? "text-red-600"
                              : stockQty <= 10
                                ? "text-amber-600"
                                : "text-emerald-600",
                          )}
                        >
                          {stockQty <= 0
                            ? "Out of Stock"
                            : `${stockQty} in stock`}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold",
                            getStatusBadgeClasses(displayStatus),
                          )}
                        >
                          {displayStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/admin/products/edit/${product._id || product.id}`}
                          >
                            <button
                              type="button"
                              aria-label={`Edit ${product.name}`}
                              className="p-2 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-all"
                            >
                              <Edit2 className="w-5 h-5" />
                            </button>
                          </Link>
                          <button
                            type="button"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => handleDelete(product._id)}
                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-5 h-5" />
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
              onPageChange={(nextPage) => {
                setPage(nextPage);
                setSelectedIds([]);
              }}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <BulkUpdateModal
        isOpen={isBulkUpdateOpen}
        onClose={() => setIsBulkUpdateOpen(false)}
        selectedProducts={selectedProducts}
        onSuccess={() => setSelectedIds([])}
      />

      <BulkImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
      />

      <DeleteConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        isLoading={isDeleting}
        title="Delete Product"
        description="Are you sure you want to permanently delete this product? This action cannot be undone."
      />
    </div>
  );
}
