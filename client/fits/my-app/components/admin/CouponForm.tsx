"use client";

import React, { useMemo, useState } from "react";
import {
  Percent,
  DollarSign,
  Sparkles,
  Calendar,
  Tag,
  Package,
  Globe,
  Search,
  Check,
  ShieldCheck,
} from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import {
  Coupon,
  CouponScope,
  DiscountType,
  SaveCouponPayload,
} from "@/services/coupons";
import { Product } from "@/types";
import { cn } from "@/lib/utils";

interface CouponFormProps {
  initialData?: Coupon;
  categories: string[];
  products: Product[];
  onSubmit: (payload: SaveCouponPayload) => void;
  isLoading?: boolean;
}

function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function generateRandomCode() {
  const prefixes = ["SAVE", "FITS", "DEAL", "VIP", "WELCOME", "FLASH"];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${suffix}`;
}

export const CouponForm: React.FC<CouponFormProps> = ({
  initialData,
  categories,
  products,
  onSubmit,
  isLoading,
}) => {
  const [code, setCode] = useState(initialData?.code || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [discountType, setDiscountType] = useState<DiscountType>(
    initialData?.discountType || "percentage",
  );
  const [discountValue, setDiscountValue] = useState<string>(
    initialData?.discountValue !== undefined
      ? String(initialData.discountValue)
      : "10",
  );
  const [minOrderAmount, setMinOrderAmount] = useState<string>(
    initialData?.minOrderAmount !== undefined
      ? String(initialData.minOrderAmount)
      : "0",
  );
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<string>(
    initialData?.maxDiscountAmount !== null &&
      initialData?.maxDiscountAmount !== undefined
      ? String(initialData.maxDiscountAmount)
      : "",
  );
  const [startsAt, setStartsAt] = useState<string>(
    toDateTimeLocal(initialData?.startsAt),
  );
  const [expiresAt, setExpiresAt] = useState<string>(
    toDateTimeLocal(initialData?.expiresAt),
  );
  const [usageLimit, setUsageLimit] = useState<string>(
    initialData?.usageLimit !== null && initialData?.usageLimit !== undefined
      ? String(initialData.usageLimit)
      : "",
  );
  const [perUserLimit, setPerUserLimit] = useState<string>(
    initialData?.perUserLimit !== null &&
      initialData?.perUserLimit !== undefined
      ? String(initialData.perUserLimit)
      : "",
  );
  const [firstOrderOnly, setFirstOrderOnly] = useState<boolean>(
    Boolean(initialData?.firstOrderOnly),
  );
  const [isActive, setIsActive] = useState<boolean>(
    initialData ? initialData.isActive : true,
  );
  const [scope, setScope] = useState<CouponScope>(initialData?.scope || "all");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialData?.applicableCategories || [],
  );
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>(
    (initialData?.applicableProducts || []).map((p) =>
      typeof p === "string" ? p : p._id,
    ),
  );
  const [productSearch, setProductSearch] = useState("");

  const allCategoryOptions = useMemo(
    () => Array.from(new Set([...categories, ...selectedCategories])).sort(),
    [categories, selectedCategories],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload: SaveCouponPayload = {
      code: code.trim().toUpperCase(),
      description: description.trim(),
      discountType,
      discountValue: Number(discountValue),
      minOrderAmount: minOrderAmount !== "" ? Number(minOrderAmount) : 0,
      maxDiscountAmount:
        maxDiscountAmount !== "" ? Number(maxDiscountAmount) : null,
      startsAt: startsAt ? new Date(startsAt).toISOString() : null,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      usageLimit: usageLimit !== "" ? Math.round(Number(usageLimit)) : null,
      perUserLimit:
        perUserLimit !== "" ? Math.round(Number(perUserLimit)) : null,
      firstOrderOnly,
      scope,
      applicableCategories: scope === "categories" ? selectedCategories : [],
      applicableProducts: scope === "products" ? selectedProductIds : [],
      isActive,
    };

    onSubmit(payload);
  };

  const isScopeValid =
    scope === "all" ||
    (scope === "categories" && selectedCategories.length > 0) ||
    (scope === "products" && selectedProductIds.length > 0);

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 pb-12"
    >
      {/* Left 2 Columns: Configuration Cards */}
      <div className="lg:col-span-2 space-y-6">
        {/* 1. Code & Discount Type */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-lg font-bold text-gray-900">
            Coupon Code & Discount Value
          </h2>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <Input
                label="Coupon Code"
                value={code}
                onChange={(e) =>
                  setCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9_-]/g, ""),
                  )
                }
                placeholder="e.g. SUMMER20"
                required
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCode(generateRandomCode())}
              className="flex items-center gap-2 shrink-0"
            >
              <Sparkles className="w-4 h-4" /> Generate Code
            </Button>
          </div>

          <Textarea
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. 20% off summer collection for orders over $100"
          />

          {/* Discount Type Cards */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Discount Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDiscountType("percentage")}
                className={cn(
                  "p-4 rounded-xl border text-left transition-all flex items-center gap-3",
                  discountType === "percentage"
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-gray-200 hover:bg-gray-50",
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                    discountType === "percentage"
                      ? "bg-primary text-white"
                      : "bg-gray-100 text-gray-500",
                  )}
                >
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-gray-900">
                    Percentage Discount
                  </p>
                  <p className="text-xs text-gray-500">
                    e.g. 15% off eligible items
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDiscountType("fixed")}
                className={cn(
                  "p-4 rounded-xl border text-left transition-all flex items-center gap-3",
                  discountType === "fixed"
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-gray-200 hover:bg-gray-50",
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                    discountType === "fixed"
                      ? "bg-primary text-white"
                      : "bg-gray-100 text-gray-500",
                  )}
                >
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-gray-900">
                    Fixed Amount Discount
                  </p>
                  <p className="text-xs text-gray-500">
                    e.g. $25.00 off order total
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Input
              label={
                discountType === "percentage"
                  ? "Discount Percentage (%)"
                  : "Discount Amount ($)"
              }
              type="number"
              step="any"
              min="0.01"
              max={discountType === "percentage" ? "100" : undefined}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={discountType === "percentage" ? "20" : "25.00"}
              required
            />
            <Input
              label="Maximum Discount Amount ($)"
              type="number"
              step="any"
              min="0"
              value={maxDiscountAmount}
              onChange={(e) => setMaxDiscountAmount(e.target.value)}
              placeholder="No cap (optional)"
              helperText="Caps the maximum savings (especially useful for % discounts)."
            />
          </div>
        </div>

        {/* 2. Eligibility, Limits & Expiry */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-gray-900">
              Rules, Usage Limits & Expiry Dates
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Minimum Order Amount ($)"
              type="number"
              step="any"
              min="0"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              placeholder="0.00"
            />
            <Input
              label="Total Usage Limit"
              type="number"
              min="1"
              step="1"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              placeholder="Unlimited"
            />
            <Input
              label="Limit Per Customer"
              type="number"
              min="1"
              step="1"
              value={perUserLimit}
              onChange={(e) => setPerUserLimit(e.target.value)}
              placeholder="Unlimited"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Date (optional)"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
            <Input
              label="Expiry Date (optional)"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-gray-200 bg-gray-50/60 cursor-pointer">
              <input
                type="checkbox"
                checked={firstOrderOnly}
                onChange={(e) => setFirstOrderOnly(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  First-Order Discount Only
                </p>
                <p className="text-xs text-gray-500">
                  Restrict to new customers with no prior orders.
                </p>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-gray-200 bg-gray-50/60 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  Active Coupon
                </p>
                <p className="text-xs text-gray-500">
                  Uncheck to pause or disable this coupon immediately.
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* 3. Applicability Scope (All / Categories / Products) */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <h2 className="text-lg font-bold text-gray-900">Applies To</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: "all" as const,
                label: "All Products",
                sub: "Entire store catalog",
                icon: Globe,
              },
              {
                id: "categories" as const,
                label: "Specific Categories",
                sub: "Category-specific discount",
                icon: Tag,
              },
              {
                id: "products" as const,
                label: "Specific Products",
                sub: "Product-specific discount",
                icon: Package,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const selected = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3",
                    selected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-gray-200 hover:bg-gray-50",
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 mt-0.5",
                      selected ? "text-primary" : "text-gray-400",
                    )}
                  />
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {opt.label}
                    </p>
                    <p className="text-xs text-gray-500">{opt.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Category Picker */}
          {scope === "categories" && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>
                  Select eligible categories ({selectedCategories.length}{" "}
                  selected)
                </span>
                {selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategories([])}
                    className="text-primary hover:underline"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {allCategoryOptions.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No categories available yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allCategoryOptions.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={cn(
                          "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5",
                          active
                            ? "bg-primary text-white border-primary"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100",
                        )}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Product Picker */}
          {scope === "products" && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>
                  Select eligible products ({selectedProductIds.length}{" "}
                  selected)
                </span>
                {selectedProductIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="text-primary hover:underline"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search products to include..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl">
                {filteredProducts.length === 0 ? (
                  <p className="p-6 text-center text-sm text-gray-500">
                    No matching products found.
                  </p>
                ) : (
                  filteredProducts.map((product) => {
                    const checked = selectedProductIds.includes(product._id);
                    return (
                      <label
                        key={product._id}
                        className={cn(
                          "flex items-center justify-between gap-3 p-3 cursor-pointer hover:bg-gray-50 transition-colors",
                          checked && "bg-primary/[0.04]",
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProduct(product._id)}
                            className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">
                              {product.name}
                            </p>
                            <p className="text-xs text-gray-400">
                              {product.category}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-gray-700 shrink-0">
                          ${(product.price ?? 0).toFixed(2)}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Live Summary & Submit */}
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5 sticky top-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <h3 className="text-base font-bold text-gray-900">
              Coupon Summary
            </h3>
          </div>

          <div className="rounded-xl bg-gray-900 text-white p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-gray-400">
              Promo Code
            </p>
            <p className="text-xl font-mono font-bold tracking-wider">
              {code.trim() || "YOURCODE"}
            </p>
            <p className="text-sm text-emerald-300 font-semibold pt-1">
              {discountType === "percentage"
                ? `${discountValue || 0}% OFF`
                : `$${Number(discountValue || 0).toFixed(2)} OFF`}
              {maxDiscountAmount !== ""
                ? ` (up to $${Number(maxDiscountAmount).toFixed(2)})`
                : ""}
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-gray-600">
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Applies to</span>
              <span className="font-semibold text-gray-900 text-right">
                {scope === "all"
                  ? "All products"
                  : scope === "categories"
                    ? `${selectedCategories.length} categor${
                        selectedCategories.length === 1 ? "y" : "ies"
                      }`
                    : `${selectedProductIds.length} product${
                        selectedProductIds.length === 1 ? "" : "s"
                      }`}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Min order</span>
              <span className="font-semibold text-gray-900">
                {Number(minOrderAmount || 0) > 0
                  ? `$${Number(minOrderAmount).toFixed(2)}`
                  : "None"}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Usage limit</span>
              <span className="font-semibold text-gray-900">
                {usageLimit ? `${usageLimit} total` : "Unlimited"}
                {perUserLimit ? ` · ${perUserLimit}/user` : ""}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Eligibility</span>
              <span className="font-semibold text-gray-900">
                {firstOrderOnly ? "First order only" : "All customers"}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Expiry</span>
              <span className="font-semibold text-gray-900">
                {expiresAt
                  ? new Date(expiresAt).toLocaleDateString()
                  : "Never expires"}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-gray-400">Status</span>
              <span
                className={cn(
                  "font-semibold",
                  isActive ? "text-emerald-600" : "text-gray-500",
                )}
              >
                {isActive ? "Active" : "Disabled"}
              </span>
            </li>
          </ul>

          {!isScopeValid && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
              Please select at least one{" "}
              {scope === "categories" ? "category" : "product"} before saving.
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-2 border-t border-gray-100">
            <Button
              type="submit"
              className="w-full"
              disabled={!code.trim() || !discountValue || !isScopeValid}
              isLoading={isLoading}
            >
              {initialData ? "Update Coupon" : "Create Coupon"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => window.history.back()}
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
};
