"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRightLeft,
  Search,
  X,
  ShoppingCart,
  Star,
  CheckCircle2,
  XCircle,
  Package,
  Share2,
  Sparkles,
  Loader2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { Breadcrumb, Button, Loader } from "@/components/ui";
import {
  useProduct,
  useProductQuickSearch,
  useProducts,
} from "@/hooks/Products/useProducts";
import { useCartApi } from "@/hooks";
import { useCart } from "@/contexts/CartContext";
import {
  CompareProductSummary,
  useCompareStore,
} from "@/stores/compareStore";
import type { Product } from "@/types";
import { cn } from "@/lib/utils";

function getEffectivePrice(p: Product) {
  if (p.discountPrice && p.discountPrice > 0 && p.discountPrice < p.price) {
    return p.discountPrice;
  }
  if (p.salePrice && p.salePrice > 0 && p.salePrice < p.price) {
    return p.salePrice;
  }
  return p.price ?? 0;
}

function getBrandName(p?: Product) {
  if (!p?.brand) return "—";
  if (typeof p.brand === "object") return p.brand.name || "—";
  return p.brand || "—";
}

function getRatingInfo(p?: Product) {
  const rec = p as Product & { averageRating?: number; reviewCount?: number };
  return {
    rating: Number(rec?.averageRating ?? rec?.rating ?? 0),
    count: Number(rec?.reviewCount ?? 0),
  };
}

/* ============================================================================
 * Inline Product Picker for Slot 1 or Slot 2
 * ============================================================================ */

interface SlotPickerProps {
  slotLabel: string;
  excludeId?: string;
  onSelect: (summary: CompareProductSummary) => void;
  onCancel?: () => void;
}

const SlotPicker: React.FC<SlotPickerProps> = ({
  slotLabel,
  excludeId,
  onSelect,
  onCancel,
}) => {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 150);
    return () => clearTimeout(t);
  }, [query]);

  const { data: quickData, isFetching: isSearching } = useProductQuickSearch(
    debounced,
    6,
  );
  const { data: defaultData, isLoading: isLoadingDefault } = useProducts({
    page: 1,
    limit: 6,
  });

  const candidates: Product[] = (
    debounced ? quickData?.data || [] : defaultData?.data || []
  ).filter((p) => p._id !== excludeId);

  return (
    <div className="bg-gray-50/70 border-2 border-dashed border-gray-200 rounded-2xl p-4 space-y-3 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          {slotLabel}
        </span>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs text-gray-400 hover:text-gray-700 inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search product to compare..."
          className="w-full pl-9 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
        {isSearching && debounced && (
          <Loader2 className="w-4 h-4 text-primary animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>

      <div className="divide-y divide-gray-200/70 bg-white rounded-xl border border-gray-200 overflow-hidden max-h-60 overflow-y-auto flex-1">
        {isLoadingDefault && !debounced ? (
          <div className="p-6 text-center text-xs text-gray-400">
            Loading products...
          </div>
        ) : candidates.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-400">
            No matching products found.
          </div>
        ) : (
          candidates.map((p) => {
            const effPrice = getEffectivePrice(p);
            return (
              <button
                key={p._id}
                type="button"
                onClick={() =>
                  onSelect({
                    id: p._id,
                    name: p.name,
                    price: p.price,
                    salePrice: p.discountPrice || p.salePrice,
                    image: p.images?.[0],
                    category: p.category,
                  })
                }
                className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-primary/5 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                  {p.images?.[0] ? (
                    <img
                      src={p.images[0]}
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
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-900 truncate">
                    {p.name}
                  </p>
                  <p className="text-[11px] text-gray-400 truncate">
                    {p.category}
                  </p>
                </div>
                <span className="text-xs font-bold text-gray-900 shrink-0">
                  ${effPrice.toFixed(2)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * Main Compare View
 * ============================================================================ */

function CompareContent() {
  const searchParams = useSearchParams();
  const paramP1 = searchParams.get("p1") || undefined;
  const paramP2 = searchParams.get("p2") || undefined;

  const items = useCompareStore((s) => s.items);
  const setSlot = useCompareStore((s) => s.setSlot);
  const removeProduct = useCompareStore((s) => s.removeProduct);
  const clearAll = useCompareStore((s) => s.clearAll);

  const [editingSlot, setEditingSlot] = useState<0 | 1 | null>(null);
  const [differencesOnly, setDifferencesOnly] = useState(false);

  const { addToCart } = useCartApi();
  const { openCart } = useCart();

  const id1 = paramP1 || items[0]?.id || "";
  const id2 = paramP2 || items[1]?.id || "";

  const { data: product1, isLoading: loading1 } = useProduct(id1);
  const { data: product2, isLoading: loading2 } = useProduct(id2);

  // Sync URL query params into store if visited via shareable link
  useEffect(() => {
    if (paramP1 && product1 && items[0]?.id !== product1._id) {
      setSlot(0, {
        id: product1._id,
        name: product1.name,
        price: product1.price,
        salePrice: product1.discountPrice || product1.salePrice,
        image: product1.images?.[0],
        category: product1.category,
      });
    }
  }, [paramP1, product1, items, setSlot]);

  useEffect(() => {
    if (paramP2 && product2 && items[1]?.id !== product2._id) {
      setSlot(1, {
        id: product2._id,
        name: product2.name,
        price: product2.price,
        salePrice: product2.discountPrice || product2.salePrice,
        image: product2.images?.[0],
        category: product2.category,
      });
    }
  }, [paramP2, product2, items, setSlot]);

  const price1 = product1 ? getEffectivePrice(product1) : null;
  const price2 = product2 ? getEffectivePrice(product2) : null;
  const rating1 = getRatingInfo(product1);
  const rating2 = getRatingInfo(product2);

  const cheaperSlot: 0 | 1 | null =
    price1 !== null && price2 !== null && price1 !== price2
      ? price1 < price2
        ? 0
        : 1
      : null;

  const higherRatedSlot: 0 | 1 | null =
    product1 && product2 && rating1.rating !== rating2.rating
      ? rating1.rating > rating2.rating
        ? 0
        : 1
      : null;

  const priceDiff =
    price1 !== null && price2 !== null ? Math.abs(price1 - price2) : 0;

  // Merge all unique technical specification keys across both products
  const allSpecKeys = useMemo(() => {
    const keys = new Set<string>();
    (product1?.specifications || []).forEach((s) => {
      if (s.key?.trim()) keys.add(s.key.trim());
    });
    (product2?.specifications || []).forEach((s) => {
      if (s.key?.trim()) keys.add(s.key.trim());
    });
    return Array.from(keys);
  }, [product1, product2]);

  const getSpecVal = (p: Product | undefined, key: string) => {
    const found = (p?.specifications || []).find(
      (s) => s.key?.trim().toLowerCase() === key.toLowerCase(),
    );
    return found?.value?.trim() || "—";
  };

  const handleCopyShareLink = async () => {
    if (!id1 || !id2) return;
    const url = `${window.location.origin}/compare?p1=${encodeURIComponent(
      id1,
    )}&p2=${encodeURIComponent(id2)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Comparison link copied!");
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const handleSwapOrder = () => {
    if (items.length < 2) return;
    const first = items[0];
    const second = items[1];
    clearAll();
    setSlot(0, second);
    setSlot(1, first);
  };

  const handleAdd = (p: Product) => {
    addToCart({ productId: p._id, quantity: 1 });
    openCart(true);
  };

  const bothLoaded = Boolean(product1 && product2);

  const comparisonRows = useMemo(() => {
    const rows: {
      key: string;
      label: string;
      val1: React.ReactNode;
      val2: React.ReactNode;
      isDifferent: boolean;
    }[] = [];

    if (!product1 && !product2) return rows;

    // 1. Price
    rows.push({
      key: "price",
      label: "Price",
      val1: product1 ? (
        <div className="space-y-1">
          <span className="text-lg font-bold text-gray-900">
            ${(price1 ?? 0).toFixed(2)}
          </span>
          {price1 !== null && price1 < product1.price && (
            <span className="ml-2 text-xs text-gray-400 line-through">
              ${product1.price.toFixed(2)}
            </span>
          )}
          {cheaperSlot === 0 && priceDiff > 0 && (
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                <Sparkles className="w-3 h-3" /> Cheaper by $
                {priceDiff.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      ) : (
        "—"
      ),
      val2: product2 ? (
        <div className="space-y-1">
          <span className="text-lg font-bold text-gray-900">
            ${(price2 ?? 0).toFixed(2)}
          </span>
          {price2 !== null && price2 < product2.price && (
            <span className="ml-2 text-xs text-gray-400 line-through">
              ${product2.price.toFixed(2)}
            </span>
          )}
          {cheaperSlot === 1 && priceDiff > 0 && (
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                <Sparkles className="w-3 h-3" /> Cheaper by $
                {priceDiff.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      ) : (
        "—"
      ),
      isDifferent: price1 !== price2,
    });

    // 2. Rating
    rows.push({
      key: "rating",
      label: "Customer Rating",
      val1: product1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-gray-900">
            {rating1.rating > 0 ? rating1.rating.toFixed(1) : "No ratings"}
          </span>
          {rating1.count > 0 && (
            <span className="text-xs text-gray-400">({rating1.count})</span>
          )}
          {higherRatedSlot === 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
              Higher Rated
            </span>
          )}
        </div>
      ) : (
        "—"
      ),
      val2: product2 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-gray-900">
            {rating2.rating > 0 ? rating2.rating.toFixed(1) : "No ratings"}
          </span>
          {rating2.count > 0 && (
            <span className="text-xs text-gray-400">({rating2.count})</span>
          )}
          {higherRatedSlot === 1 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
              Higher Rated
            </span>
          )}
        </div>
      ) : (
        "—"
      ),
      isDifferent: rating1.rating !== rating2.rating,
    });

    // 3. Brand
    const b1 = getBrandName(product1);
    const b2 = getBrandName(product2);
    rows.push({
      key: "brand",
      label: "Brand",
      val1: b1,
      val2: b2,
      isDifferent: b1 !== b2,
    });

    // 4. Category
    const c1 = product1?.category || "—";
    const c2 = product2?.category || "—";
    rows.push({
      key: "category",
      label: "Category",
      val1: c1,
      val2: c2,
      isDifferent: c1 !== c2,
    });

    // 5. Stock / Availability
    const inStock1 = product1 ? (product1.stock ?? 1) > 0 : false;
    const inStock2 = product2 ? (product2.stock ?? 1) > 0 : false;
    rows.push({
      key: "availability",
      label: "Availability",
      val1: product1 ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-semibold",
            inStock1 ? "text-emerald-600" : "text-rose-600",
          )}
        >
          {inStock1 ? (
            <>
              <CheckCircle2 className="w-4 h-4" /> In Stock
              {product1.stock !== undefined ? ` (${product1.stock})` : ""}
            </>
          ) : (
            <>
              <XCircle className="w-4 h-4" /> Out of Stock
            </>
          )}
        </span>
      ) : (
        "—"
      ),
      val2: product2 ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-semibold",
            inStock2 ? "text-emerald-600" : "text-rose-600",
          )}
        >
          {inStock2 ? (
            <>
              <CheckCircle2 className="w-4 h-4" /> In Stock
              {product2.stock !== undefined ? ` (${product2.stock})` : ""}
            </>
          ) : (
            <>
              <XCircle className="w-4 h-4" /> Out of Stock
            </>
          )}
        </span>
      ) : (
        "—"
      ),
      isDifferent: inStock1 !== inStock2,
    });

    // 6. Key Features
    const f1 = product1?.features || [];
    const f2 = product2?.features || [];
    if (f1.length > 0 || f2.length > 0) {
      rows.push({
        key: "features",
        label: "Key Features",
        val1:
          f1.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-xs text-gray-700">
              {f1.map((f, idx) => (
                <li key={idx}>{f}</li>
              ))}
            </ul>
          ) : (
            "—"
          ),
        val2:
          f2.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-xs text-gray-700">
              {f2.map((f, idx) => (
                <li key={idx}>{f}</li>
              ))}
            </ul>
          ) : (
            "—"
          ),
        isDifferent: f1.join("|") !== f2.join("|"),
      });
    }

    // 7. Merged Technical Specifications
    for (const specKey of allSpecKeys) {
      const s1 = getSpecVal(product1, specKey);
      const s2 = getSpecVal(product2, specKey);
      rows.push({
        key: `spec-${specKey}`,
        label: specKey,
        val1: s1,
        val2: s2,
        isDifferent: s1.toLowerCase() !== s2.toLowerCase(),
      });
    }

    // 8. Description
    if (product1?.description || product2?.description) {
      rows.push({
        key: "description",
        label: "Description",
        val1: (
          <p className="text-xs text-gray-600 leading-relaxed">
            {product1?.description || "—"}
          </p>
        ),
        val2: (
          <p className="text-xs text-gray-600 leading-relaxed">
            {product2?.description || "—"}
          </p>
        ),
        isDifferent: product1?.description !== product2?.description,
      });
    }

    return differencesOnly && bothLoaded
      ? rows.filter((r) => r.isDifferent)
      : rows;
  }, [
    product1,
    product2,
    price1,
    price2,
    cheaperSlot,
    priceDiff,
    rating1,
    rating2,
    higherRatedSlot,
    allSpecKeys,
    differencesOnly,
    bothLoaded,
  ]);

  const renderSlotHeader = (
    slotIdx: 0 | 1,
    product: Product | undefined,
    isLoading: boolean,
  ) => {
    const otherId = slotIdx === 0 ? id2 : id1;

    if (editingSlot === slotIdx || (!product && !isLoading)) {
      return (
        <SlotPicker
          slotLabel={slotIdx === 0 ? "Select Product 1" : "Select Product 2"}
          excludeId={otherId}
          onSelect={(summary) => {
            setSlot(slotIdx, summary);
            setEditingSlot(null);
          }}
          onCancel={product ? () => setEditingSlot(null) : undefined}
        />
      );
    }

    if (isLoading || !product) {
      return (
        <div className="h-64 flex items-center justify-center bg-gray-50 rounded-2xl">
          <Loader size="sm" />
        </div>
      );
    }

    const effPrice = getEffectivePrice(product);

    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col justify-between h-full space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Product {slotIdx + 1}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditingSlot(slotIdx)}
              className="text-xs font-medium text-primary hover:underline px-2 py-0.5"
            >
              Change
            </button>
            <button
              type="button"
              onClick={() => removeProduct(product._id)}
              aria-label={`Remove ${product.name}`}
              className="p-1 text-gray-400 hover:text-rose-600 rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <Link
          href={`/products/${product._id}`}
          className="group block text-center space-y-3"
        >
          <div className="h-44 w-full rounded-xl bg-gray-50 border border-gray-100 p-4 flex items-center justify-center overflow-hidden">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  e.currentTarget.src = "https://placehold.co/240x240?text=P";
                }}
              />
            ) : (
              <Package className="w-12 h-12 text-gray-300" />
            )}
          </div>
          <div>
            <h2 className="font-semibold text-gray-900 group-hover:text-primary transition-colors line-clamp-2 min-h-[2.75rem]">
              {product.name}
            </h2>
            <p className="text-lg font-bold text-primary mt-1">
              ${effPrice.toFixed(2)}
            </p>
          </div>
        </Link>

        <div className="flex gap-2 pt-2">
          <Button
            size="sm"
            onClick={() => handleAdd(product)}
            className="flex-1 flex items-center justify-center gap-1.5"
          >
            <ShoppingCart className="w-4 h-4" /> Add to Cart
          </Button>
          <Link href={`/products/${product._id}`} className="shrink-0">
            <Button size="sm" variant="outline">
              Details
            </Button>
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-accent">
      <main className="container max-w-[90%] mx-auto px-4 py-8 space-y-8">
        <Breadcrumb
          items={[{ label: "Home", href: "/" }, { label: "Compare Products" }]}
        />

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <ArrowRightLeft className="w-5 h-5" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Compare Products
              </h1>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Compare 2 products side by side across price, ratings, features,
              and technical specifications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {bothLoaded && (
              <>
                <label className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={differencesOnly}
                    onChange={(e) => setDifferencesOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  Highlight differences only
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSwapOrder}
                  className="flex items-center gap-1.5"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" /> Swap
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyShareLink}
                  className="flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share
                </Button>
              </>
            )}
            {items.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={clearAll}
                className="flex items-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>

        {/* Two Product Columns Header */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderSlotHeader(0, product1, loading1)}
          {renderSlotHeader(1, product2, loading2)}
        </div>

        {/* Comparison Matrix */}
        {(product1 || product2) && (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                Side-by-Side Comparison
              </h2>
              {bothLoaded && (
                <span className="text-xs text-gray-500">
                  {comparisonRows.length} attribute
                  {comparisonRows.length === 1 ? "" : "s"} shown
                </span>
              )}
            </div>

            {comparisonRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">
                Both products have identical values for all compared attributes.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {comparisonRows.map((row) => (
                      <tr
                        key={row.key}
                        className={cn(
                          bothLoaded &&
                            row.isDifferent &&
                            "bg-blue-50/30",
                        )}
                      >
                        <th className="w-40 sm:w-52 px-6 py-4 bg-gray-50/70 font-semibold text-gray-700 align-top border-r border-gray-100">
                          {row.label}
                        </th>
                        <td className="w-1/2 px-6 py-4 text-gray-800 align-top border-r border-gray-100">
                          {row.val1}
                        </td>
                        <td className="w-1/2 px-6 py-4 text-gray-800 align-top">
                          {row.val2}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader size="lg" />
        </div>
      }
    >
      <CompareContent />
    </Suspense>
  );
}
