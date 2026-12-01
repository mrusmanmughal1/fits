"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightLeft, X, Package } from "lucide-react";
import { useCompareStore, MAX_COMPARE_PRODUCTS } from "@/stores/compareStore";
import { Button } from "@/components/ui";

export const CompareTray: React.FC = () => {
  const pathname = usePathname();
  const items = useCompareStore((s) => s.items);
  const removeProduct = useCompareStore((s) => s.removeProduct);
  const clearAll = useCompareStore((s) => s.clearAll);

  if (
    items.length === 0 ||
    pathname?.startsWith("/admin") ||
    pathname === "/compare"
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl">
      <div className="bg-white/95 backdrop-blur-md border border-gray-200 shadow-2xl rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-2.5 flex-1">
          {[0, 1].map((slot) => {
            const item = items[slot];
            if (!item) {
              return (
                <div
                  key={slot}
                  className="border border-dashed border-gray-300 rounded-xl px-3 py-2 flex items-center justify-center text-xs text-gray-400"
                >
                  Select 2nd product
                </div>
              );
            }
            return (
              <div
                key={item.id}
                className="flex items-center gap-2.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 min-w-0"
              >
                <div className="w-9 h-9 rounded-lg bg-white border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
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
                    {item.name}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    ${(item.salePrice || item.price || 0).toFixed(2)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeProduct(item.id)}
                  aria-label={`Remove ${item.name} from compare`}
                  className="p-1 text-gray-400 hover:text-gray-700 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-medium text-gray-500 hover:text-gray-800 px-2 py-1"
          >
            Clear
          </button>
          <Link href="/compare">
            <Button
              size="sm"
              className="flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Compare ({items.length}/{MAX_COMPARE_PRODUCTS})
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
