"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Loader2,
  ArrowRight,
  Clock,
  Package,
} from "lucide-react";
import { useProductQuickSearch } from "@/hooks/Products/useProducts";
import { Product } from "@/types";
import { cn } from "@/lib/utils";

const RECENT_SEARCHES_KEY = "fits_recent_searches";
const MAX_RECENT = 5;

function loadRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean || typeof window === "undefined") return loadRecentSearches();
  const prev = loadRecentSearches().filter(
    (item) => item.toLowerCase() !== clean.toLowerCase(),
  );
  const next = [clean, ...prev].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "ig"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-primary/15 text-primary font-semibold rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export const HeaderSearch: React.FC = () => {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // 150ms debounce for snappy live suggestions without spamming the backend
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const { data, isFetching } = useProductQuickSearch(debouncedQuery, 6);
  const results: Product[] = debouncedQuery ? data?.data || [] : [];
  const totalResults = debouncedQuery ? data?.total || 0 : 0;

  // Reset highlighted item whenever query/results change
  useEffect(() => {
    setActiveIndex(-1);
  }, [debouncedQuery]);

  // Focus input & load recent searches on open
  useEffect(() => {
    if (isOpen) {
      setRecentSearches(loadRecentSearches());
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  // Close on click outside + global Ctrl/Cmd+K shortcut + Escape
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen(true);
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const navigateToSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches(saveRecentSearch(clean));
    setIsOpen(false);
    setQuery("");
    setDebouncedQuery("");
    router.push(`/products?search=${encodeURIComponent(clean)}`);
  };

  const navigateToProduct = (product: Product) => {
    if (query.trim()) {
      setRecentSearches(saveRecentSearch(query.trim()));
    }
    setIsOpen(false);
    setQuery("");
    setDebouncedQuery("");
    router.push(`/products/${product._id || product.id}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && results[activeIndex]) {
      navigateToProduct(results[activeIndex]);
      return;
    }
    navigateToSearch(query);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!debouncedQuery || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    }
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
  };

  const showDropdown =
    isOpen && (debouncedQuery.length > 0 || recentSearches.length > 0);

  return (
    <div ref={containerRef} className="relative flex items-center">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="p-2 text-gray-700 hover:text-primary transition-colors rounded-full hover:bg-gray-100"
          aria-label="Search products"
          title="Search products (Ctrl+K)"
        >
          <Search className="w-5 h-5" />
        </button>
      ) : (
        <div className="relative w-[220px] sm:w-[290px] md:w-[340px]">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute left-3 text-primary hover:text-primary/80 transition-colors"
            >
              {isFetching && debouncedQuery ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </button>

            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={showDropdown}
              aria-autocomplete="list"
              placeholder="Search products, brands, categories..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              className="w-full h-10 pl-9 pr-9 bg-white border border-gray-300 shadow-sm rounded-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
            />

            <button
              type="button"
              onClick={() => {
                if (query) {
                  setQuery("");
                  setDebouncedQuery("");
                  inputRef.current?.focus();
                } else {
                  setIsOpen(false);
                }
              }}
              aria-label={query ? "Clear search" : "Close search"}
              className="absolute right-2.5 p-1 text-gray-400 hover:text-gray-700 rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </form>

          {/* Instant Results / Recent Searches Dropdown */}
          {showDropdown && (
            <div className="absolute right-0 mt-2 w-[300px] sm:w-[360px] md:w-[400px] bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden z-50">
              {debouncedQuery.length === 0 ? (
                <div className="p-3">
                  <div className="flex items-center justify-between px-2 pb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[11px] text-gray-400 hover:text-gray-700"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => navigateToSearch(term)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
                      >
                        <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="truncate flex-1">{term}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-gray-300" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : results.length === 0 && !isFetching ? (
                <div className="p-6 text-center space-y-1.5">
                  <Search className="w-7 h-7 text-gray-300 mx-auto" />
                  <p className="text-sm font-semibold text-gray-900">
                    No products found
                  </p>
                  <p className="text-xs text-gray-500">
                    Try another keyword or browse{" "}
                    <Link
                      href="/products"
                      onClick={() => setIsOpen(false)}
                      className="text-primary font-medium hover:underline"
                    >
                      all products
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div>
                  <div className="px-4 py-2 bg-gray-50/70 border-b border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                    <span className="font-semibold uppercase tracking-wider">
                      Products
                    </span>
                    <span>
                      {isFetching
                        ? "Searching..."
                        : `${totalResults} result${totalResults === 1 ? "" : "s"}`}
                    </span>
                  </div>

                  <ul
                    role="listbox"
                    className="divide-y divide-gray-100 max-h-80 overflow-y-auto"
                  >
                    {results.map((product, idx) => {
                      const isActive = idx === activeIndex;
                      const brandName =
                        product.brand && typeof product.brand === "object"
                          ? product.brand.name
                          : "";
                      const effectivePrice =
                        product.discountPrice && product.discountPrice > 0
                          ? product.discountPrice
                          : product.price;
                      const hasDiscount =
                        product.discountPrice !== undefined &&
                        product.discountPrice > 0 &&
                        product.discountPrice < product.price;

                      return (
                        <li key={product._id} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onClick={() => navigateToProduct(product)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cn(
                              "w-full px-4 py-3 flex items-center gap-3 text-left transition-colors",
                              isActive ? "bg-primary/5" : "hover:bg-gray-50",
                            )}
                          >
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

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                <HighlightMatch
                                  text={product.name}
                                  query={debouncedQuery}
                                />
                              </p>
                              <p className="text-xs text-gray-500 truncate mt-0.5">
                                {product.category}
                                {brandName ? ` · ${brandName}` : ""}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-gray-900">
                                ${(effectivePrice ?? 0).toFixed(2)}
                              </p>
                              {hasDiscount && (
                                <p className="text-[11px] text-gray-400 line-through">
                                  ${(product.price ?? 0).toFixed(2)}
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <button
                    type="button"
                    onClick={() => navigateToSearch(debouncedQuery)}
                    className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 border-t border-gray-100 text-xs font-semibold text-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    View all {totalResults} results for &ldquo;{debouncedQuery}
                    &rdquo;
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
