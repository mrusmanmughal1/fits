"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const MAX_COMPARE_PRODUCTS = 2;

export interface CompareProductSummary {
  id: string;
  name: string;
  price: number;
  salePrice?: number;
  image?: string;
  category?: string;
}

interface CompareState {
  items: CompareProductSummary[];
}

interface CompareActions {
  toggleProduct: (
    item: CompareProductSummary,
  ) => "added" | "removed" | "full";
  setSlot: (slotIndex: 0 | 1, item: CompareProductSummary) => void;
  removeProduct: (id: string) => void;
  clearAll: () => void;
}

export const useCompareStore = create<CompareState & CompareActions>()(
  persist(
    (set, get) => ({
      items: [],

      toggleProduct: (item) => {
        const current = get().items;
        const exists = current.some((p) => p.id === item.id);
        if (exists) {
          set({ items: current.filter((p) => p.id !== item.id) });
          return "removed";
        }
        if (current.length >= MAX_COMPARE_PRODUCTS) {
          return "full";
        }
        set({ items: [...current, item] });
        return "added";
      },

      setSlot: (slotIndex, item) => {
        const current = [...get().items];
        // Prevent duplicate in the other slot
        const otherIdx = slotIndex === 0 ? 1 : 0;
        if (current[otherIdx]?.id === item.id) {
          return;
        }
        if (slotIndex === 0) {
          if (current.length === 0) {
            set({ items: [item] });
          } else {
            current[0] = item;
            set({ items: current.slice(0, MAX_COMPARE_PRODUCTS) });
          }
        } else {
          if (current.length === 0) {
            set({ items: [item] });
          } else {
            current[1] = item;
            set({ items: current.slice(0, MAX_COMPARE_PRODUCTS) });
          }
        }
      },

      removeProduct: (id) => {
        set({ items: get().items.filter((p) => p.id !== id) });
      },

      clearAll: () => set({ items: [] }),
    }),
    {
      name: "fits_compare",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
