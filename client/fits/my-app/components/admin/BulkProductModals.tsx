"use client";

import React, { useRef, useState } from "react";
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  Boxes,
  Tag,
} from "lucide-react";
import { Button, Input, Modal, Select } from "@/components/ui";
import { Product } from "@/types";
import {
  BulkImportResult,
  BulkUpdateProductsPayload,
  DiscountPriceUpdateMode,
  PriceUpdateMode,
  ProductStatus,
  StockUpdateMode,
} from "@/services/products";
import {
  useBulkImportProducts,
  useBulkUpdateProducts,
} from "@/hooks/Products/useProducts";
import {
  downloadProductTemplate,
  ParsedSpreadsheetResult,
  parseProductSpreadsheet,
} from "@/lib/productSpreadsheet";
import { cn } from "@/lib/utils";

/* ============================================================================
 * Bulk Update Price, Stock & Status Modal
 * ============================================================================ */

interface BulkUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProducts: Product[];
  onSuccess?: () => void;
}

function previewPrice(
  currentPrice: number,
  mode: PriceUpdateMode,
  value: number,
): number {
  if (Number.isNaN(value)) return currentPrice;
  let next = currentPrice;
  switch (mode) {
    case "set":
      next = value;
      break;
    case "increase_amount":
      next = currentPrice + value;
      break;
    case "decrease_amount":
      next = Math.max(0, currentPrice - value);
      break;
    case "increase_percent":
      next = currentPrice * (1 + value / 100);
      break;
    case "decrease_percent":
      next = Math.max(0, currentPrice * (1 - value / 100));
      break;
  }
  return Math.round(Math.max(0, next) * 100) / 100;
}

function previewStock(
  currentStock: number,
  mode: StockUpdateMode,
  value: number,
): number {
  if (Number.isNaN(value)) return currentStock;
  const v = Math.round(value);
  switch (mode) {
    case "set":
      return Math.max(0, v);
    case "increase":
      return Math.max(0, currentStock + v);
    case "decrease":
      return Math.max(0, currentStock - v);
  }
}

export const BulkUpdateModal: React.FC<BulkUpdateModalProps> = ({
  isOpen,
  onClose,
  selectedProducts,
  onSuccess,
}) => {
  const [enablePrice, setEnablePrice] = useState(true);
  const [priceMode, setPriceMode] = useState<PriceUpdateMode>("set");
  const [priceValue, setPriceValue] = useState("");

  const [enableDiscount, setEnableDiscount] = useState(false);
  const [discountMode, setDiscountMode] =
    useState<DiscountPriceUpdateMode>("percent_off");
  const [discountValue, setDiscountValue] = useState("");

  const [enableStock, setEnableStock] = useState(false);
  const [stockMode, setStockMode] = useState<StockUpdateMode>("set");
  const [stockValue, setStockValue] = useState("");

  const [enableStatus, setEnableStatus] = useState(false);
  const [statusValue, setStatusValue] = useState<ProductStatus>("Published");

  const { mutate: bulkUpdate, isPending } = useBulkUpdateProducts();

  const canSubmit =
    selectedProducts.length > 0 &&
    ((enablePrice && priceValue !== "" && Number(priceValue) >= 0) ||
      (enableDiscount &&
        (discountMode === "clear" ||
          (discountValue !== "" && Number(discountValue) >= 0))) ||
      (enableStock && stockValue !== "" && Number(stockValue) >= 0) ||
      enableStatus);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const payload: BulkUpdateProductsPayload = {
      ids: selectedProducts.map((p) => p._id),
    };

    if (enablePrice && priceValue !== "") {
      payload.priceAction = {
        mode: priceMode,
        value: Number(priceValue),
      };
    }

    if (enableDiscount) {
      payload.discountPriceAction = {
        mode: discountMode,
        ...(discountMode !== "clear" && discountValue !== ""
          ? { value: Number(discountValue) }
          : {}),
      };
    }

    if (enableStock && stockValue !== "") {
      payload.stockAction = {
        mode: stockMode,
        value: Math.round(Number(stockValue)),
      };
    }

    if (enableStatus) {
      payload.status = statusValue;
    }

    bulkUpdate(payload, {
      onSuccess: () => {
        onSuccess?.();
        onClose();
      },
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Bulk Update (${selectedProducts.length} selected)`}
      className="max-w-2xl"
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-5 max-h-[75vh] overflow-y-auto pr-1"
      >
        <p className="text-sm text-gray-500">
          Choose which fields to update across all {selectedProducts.length}{" "}
          selected product{selectedProducts.length === 1 ? "" : "s"}.
        </p>

        {/* Price Update Section */}
        <div
          className={cn(
            "rounded-2xl border p-4 space-y-4 transition-colors",
            enablePrice
              ? "border-primary/30 bg-primary/[0.02]"
              : "border-gray-200 bg-gray-50/40",
          )}
        >
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enablePrice}
              onChange={(e) => setEnablePrice(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <DollarSign className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm text-gray-900">
              Update Price
            </span>
          </label>

          {enablePrice && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <Select
                label="Price Action"
                value={priceMode}
                onChange={(e) =>
                  setPriceMode(e.target.value as PriceUpdateMode)
                }
                options={[
                  { label: "Set fixed price ($)", value: "set" },
                  { label: "Increase by amount ($)", value: "increase_amount" },
                  { label: "Decrease by amount ($)", value: "decrease_amount" },
                  {
                    label: "Increase by percentage (%)",
                    value: "increase_percent",
                  },
                  {
                    label: "Decrease by percentage (%)",
                    value: "decrease_percent",
                  },
                ]}
              />
              <Input
                label={
                  priceMode.includes("percent") ? "Percentage (%)" : "Amount ($)"
                }
                type="number"
                step="any"
                min={0}
                value={priceValue}
                onChange={(e) => setPriceValue(e.target.value)}
                placeholder={priceMode.includes("percent") ? "e.g. 10" : "e.g. 49.99"}
              />
            </div>
          )}
        </div>

        {/* Discount Price Section */}
        <div
          className={cn(
            "rounded-2xl border p-4 space-y-4 transition-colors",
            enableDiscount
              ? "border-primary/30 bg-primary/[0.02]"
              : "border-gray-200 bg-gray-50/40",
          )}
        >
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enableDiscount}
              onChange={(e) => setEnableDiscount(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <Tag className="w-4 h-4 text-indigo-600" />
            <span className="font-semibold text-sm text-gray-900">
              Update Discount Price
            </span>
          </label>

          {enableDiscount && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <Select
                label="Discount Action"
                value={discountMode}
                onChange={(e) =>
                  setDiscountMode(e.target.value as DiscountPriceUpdateMode)
                }
                options={[
                  { label: "Apply % off price", value: "percent_off" },
                  { label: "Set fixed discount price ($)", value: "set" },
                  { label: "Remove discount price", value: "clear" },
                ]}
              />
              {discountMode !== "clear" && (
                <Input
                  label={
                    discountMode === "percent_off"
                      ? "Discount (%)"
                      : "Discount Price ($)"
                  }
                  type="number"
                  step="any"
                  min={0}
                  max={discountMode === "percent_off" ? 100 : undefined}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountMode === "percent_off" ? "e.g. 15" : "e.g. 39.99"}
                />
              )}
            </div>
          )}
        </div>

        {/* Stock Update Section */}
        <div
          className={cn(
            "rounded-2xl border p-4 space-y-4 transition-colors",
            enableStock
              ? "border-primary/30 bg-primary/[0.02]"
              : "border-gray-200 bg-gray-50/40",
          )}
        >
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enableStock}
              onChange={(e) => setEnableStock(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <Boxes className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-sm text-gray-900">
              Update Stock Quantity
            </span>
          </label>

          {enableStock && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <Select
                label="Stock Action"
                value={stockMode}
                onChange={(e) =>
                  setStockMode(e.target.value as StockUpdateMode)
                }
                options={[
                  { label: "Set exact stock", value: "set" },
                  { label: "Add to current stock (+)", value: "increase" },
                  { label: "Subtract from stock (-)", value: "decrease" },
                ]}
              />
              <Input
                label="Quantity"
                type="number"
                step={1}
                min={0}
                value={stockValue}
                onChange={(e) => setStockValue(e.target.value)}
                placeholder="e.g. 20"
              />
            </div>
          )}
        </div>

        {/* Optional Status Update */}
        <div
          className={cn(
            "rounded-2xl border p-4 space-y-4 transition-colors",
            enableStatus
              ? "border-primary/30 bg-primary/[0.02]"
              : "border-gray-200 bg-gray-50/40",
          )}
        >
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enableStatus}
              onChange={(e) => setEnableStatus(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <span className="font-semibold text-sm text-gray-900">
              Update Status
            </span>
          </label>

          {enableStatus && (
            <Select
              label="New Status"
              value={statusValue}
              onChange={(e) => setStatusValue(e.target.value as ProductStatus)}
              options={[
                { label: "Published", value: "Published" },
                { label: "Draft", value: "Draft" },
                { label: "Archived", value: "Archived" },
              ]}
            />
          )}
        </div>

        {/* Live Preview */}
        {canSubmit && (
          <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Preview (showing up to 4 selected items)
            </p>
            <div className="divide-y divide-gray-200/70">
              {selectedProducts.slice(0, 4).map((p) => {
                const newP =
                  enablePrice && priceValue !== ""
                    ? previewPrice(p.price ?? 0, priceMode, Number(priceValue))
                    : p.price ?? 0;
                const newS =
                  enableStock && stockValue !== ""
                    ? previewStock(p.stock ?? 0, stockMode, Number(stockValue))
                    : p.stock ?? 0;

                return (
                  <div
                    key={p._id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-medium text-gray-800 truncate">
                      {p.name}
                    </span>
                    <div className="flex items-center gap-3 shrink-0 text-gray-600">
                      {enablePrice && priceValue !== "" && (
                        <span>
                          ${(p.price ?? 0).toFixed(2)} →{" "}
                          <strong className="text-gray-900">
                            ${newP.toFixed(2)}
                          </strong>
                        </span>
                      )}
                      {enableStock && stockValue !== "" && (
                        <span>
                          Stock: {p.stock ?? 0} →{" "}
                          <strong className="text-gray-900">{newS}</strong>
                        </span>
                      )}
                      {enableStatus && (
                        <span>
                          Status:{" "}
                          <strong className="text-gray-900">{statusValue}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSubmit} isLoading={isPending}>
            Apply to {selectedProducts.length} Product
            {selectedProducts.length === 1 ? "" : "s"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ============================================================================
 * Bulk Import Modal (CSV / Excel .xlsx / .xls)
 * ============================================================================ */

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedSpreadsheetResult | null>(null);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(
    null,
  );

  const { mutate: bulkImport, isPending } = useBulkImportProducts();

  const resetState = () => {
    setFileName("");
    setParseError(null);
    setParsed(null);
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    setParsed(null);
    setImportResult(null);

    try {
      const result = await parseProductSpreadsheet(file);
      setParsed(result);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Failed to parse spreadsheet",
      );
    }
  };

  const handleImport = () => {
    if (!parsed || parsed.rows.length === 0) return;
    bulkImport(parsed.rows, {
      onSuccess: (res) => {
        setImportResult(res.data);
      },
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Import Products (CSV / Excel)"
      className="max-w-3xl"
    >
      <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
        {/* Template Download Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-gray-900">
                Download an import template
              </p>
              <p className="text-xs text-gray-500">
                Supports creating new products or updating existing ones by{" "}
                <code>_id</code> or <code>slug</code>.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadProductTemplate("csv")}
              className="flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> CSV Template
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadProductTemplate("excel")}
              className="flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Excel Template
            </Button>
          </div>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileChange(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-gray-300 hover:border-primary/60 hover:bg-primary/[0.02] rounded-2xl p-8 text-center cursor-pointer transition-all"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-900">
            {fileName ? fileName : "Click to upload or drag & drop a file"}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Accepted formats: <strong>.csv</strong>, <strong>.xlsx</strong>,{" "}
            <strong>.xls</strong> (up to 500 rows per batch)
          </p>
        </div>

        {/* Parse Error */}
        {parseError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-700">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Parsed Preview */}
        {parsed && !importResult && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-gray-900">
                Ready to import: {parsed.rows.length} valid product
                {parsed.rows.length === 1 ? "" : "s"}
              </span>
              {parsed.invalidRows.length > 0 && (
                <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                  {parsed.invalidRows.length} row(s) skipped due to missing
                  required fields
                </span>
              )}
            </div>

            {parsed.rows.length > 0 && (
              <div className="border border-gray-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-gray-500 uppercase">
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold">Category</th>
                      <th className="px-3 py-2 font-semibold">Brand</th>
                      <th className="px-3 py-2 font-semibold">Price</th>
                      <th className="px-3 py-2 font-semibold">Stock</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {parsed.rows.slice(0, 6).map((row, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium text-gray-900 max-w-[180px] truncate">
                          {row.name}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {row.category}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {row.brand || "—"}
                        </td>
                        <td className="px-3 py-2 font-medium text-gray-900">
                          ${row.price.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {row.stock ?? 0}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {row.status || "Published"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.rows.length > 6 && (
                  <p className="text-xs text-gray-400 text-center py-2 bg-gray-50/50 border-t border-gray-100">
                    + {parsed.rows.length - 6} more row(s)
                  </p>
                )}
              </div>
            )}

            {parsed.invalidRows.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 space-y-1 max-h-28 overflow-y-auto">
                {parsed.invalidRows.slice(0, 5).map((inv) => (
                  <p key={inv.rowNumber}>
                    Row {inv.rowNumber} ({inv.name}): {inv.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Import Result Summary */}
        {importResult && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold">
              <CheckCircle2 className="w-5 h-5" />
              Import Finished
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-white rounded-xl p-3 border border-emerald-100">
                <p className="text-xl font-bold text-emerald-700">
                  {importResult.createdCount}
                </p>
                <p className="text-xs text-gray-500">Created</p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-blue-100">
                <p className="text-xl font-bold text-blue-700">
                  {importResult.updatedCount}
                </p>
                <p className="text-xs text-gray-500">Updated</p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-rose-100">
                <p className="text-xl font-bold text-rose-700">
                  {importResult.failedCount}
                </p>
                <p className="text-xs text-gray-500">Failed</p>
              </div>
            </div>
            {importResult.errors.length > 0 && (
              <div className="rounded-xl bg-white border border-rose-200 p-3 text-xs text-rose-700 space-y-1 max-h-32 overflow-y-auto">
                {importResult.errors.map((err, idx) => (
                  <p key={idx}>
                    Row {err.row} ({err.name}): {err.message}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={handleClose}>
            {importResult ? "Done" : "Cancel"}
          </Button>
          {!importResult && (
            <Button
              type="button"
              onClick={handleImport}
              disabled={!parsed || parsed.rows.length === 0}
              isLoading={isPending}
            >
              Import {parsed?.rows.length || 0} Product
              {(parsed?.rows.length || 0) === 1 ? "" : "s"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
