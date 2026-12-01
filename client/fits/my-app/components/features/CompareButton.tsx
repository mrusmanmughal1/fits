"use client";

import React from "react";
import { ArrowRightLeft, Check } from "lucide-react";
import toast from "react-hot-toast";
import {
  CompareProductSummary,
  useCompareStore,
} from "@/stores/compareStore";
import { cn } from "@/lib/utils";

interface CompareButtonProps {
  product: CompareProductSummary;
  variant?: "icon" | "button";
  className?: string;
}

export const CompareButton: React.FC<CompareButtonProps> = ({
  product,
  variant = "button",
  className,
}) => {
  const items = useCompareStore((s) => s.items);
  const toggleProduct = useCompareStore((s) => s.toggleProduct);

  const isSelected = items.some((p) => p.id === product.id);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const result = toggleProduct(product);
    if (result === "added") {
      toast.success(`Added "${product.name}" to compare`, {
        id: "compare-feedback",
      });
    } else if (result === "removed") {
      toast.success(`Removed "${product.name}" from compare`, {
        id: "compare-feedback",
      });
    } else {
      toast.error(
        "You can compare up to 2 products at a time. Remove one or open Compare.",
        { id: "compare-feedback" },
      );
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={isSelected ? "Remove from compare" : "Add to compare"}
        title={isSelected ? "In Compare (click to remove)" : "Compare product"}
        className={cn(
          "p-2.5 rounded-full shadow-md transition-colors group/btn",
          isSelected
            ? "bg-primary text-white"
            : "bg-white text-gray-600 hover:bg-primary hover:text-white",
          className,
        )}
      >
        {isSelected ? (
          <Check size={16} className="text-white" />
        ) : (
          <ArrowRightLeft
            size={16}
            className="text-gray-600 group-hover/btn:text-white transition-colors"
          />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all",
        isSelected
          ? "bg-primary text-white border-primary shadow-sm"
          : "bg-white text-gray-700 border-gray-200 hover:border-primary hover:text-primary",
        className,
      )}
    >
      {isSelected ? (
        <>
          <Check className="w-4 h-4" /> Added to Compare
        </>
      ) : (
        <>
          <ArrowRightLeft className="w-4 h-4" /> Compare Product
        </>
      )}
    </button>
  );
};
