"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CouponForm } from "@/components/admin/CouponForm";
import { useCreateCoupon } from "@/hooks/Coupons/useCoupons";
import { useCategories } from "@/hooks/Categories/useCategories";
import { useProducts } from "@/hooks/Products/useProducts";
import { SaveCouponPayload } from "@/services/coupons";

export default function NewCouponPage() {
  const router = useRouter();
  const { data: categoriesData } = useCategories();
  const { data: productsData } = useProducts({ page: 1, limit: 100 });
  const { mutate: createCoupon, isPending } = useCreateCoupon();

  const categories = useMemo<string[]>(
    () => (Array.isArray(categoriesData) ? (categoriesData as string[]) : []),
    [categoriesData],
  );
  const products = productsData?.data || [];

  const handleSubmit = (payload: SaveCouponPayload) => {
    createCoupon(payload, {
      onSuccess: () => router.push("/admin/coupons"),
    });
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="max-w-6xl mx-auto mb-6">
        <Link
          href="/admin/coupons"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Coupons
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">Create Coupon</h1>
        <p className="text-gray-500 mt-1">
          Configure discount rules, usage caps, expiry dates, and targeted
          products or categories.
        </p>
      </div>

      <CouponForm
        categories={categories}
        products={products}
        onSubmit={handleSubmit}
        isLoading={isPending}
      />
    </div>
  );
}
