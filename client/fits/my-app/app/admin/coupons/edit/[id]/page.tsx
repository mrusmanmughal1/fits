"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button, Loader } from "@/components/ui";
import { CouponForm } from "@/components/admin/CouponForm";
import { useAdminCoupon, useUpdateCoupon } from "@/hooks/Coupons/useCoupons";
import { useCategories } from "@/hooks/Categories/useCategories";
import { useProducts } from "@/hooks/Products/useProducts";
import { SaveCouponPayload } from "@/services/coupons";

export default function EditCouponPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id || "";

  const { data: coupon, isLoading, isError } = useAdminCoupon(id);
  const { data: categoriesData } = useCategories();
  const { data: productsData } = useProducts({ page: 1, limit: 100 });
  const { mutate: updateCoupon, isPending } = useUpdateCoupon();

  const categories = useMemo<string[]>(
    () => (Array.isArray(categoriesData) ? (categoriesData as string[]) : []),
    [categoriesData],
  );
  const products = productsData?.data || [];

  const handleSubmit = (payload: SaveCouponPayload) => {
    if (!id) return;
    updateCoupon(
      { id, payload },
      {
        onSuccess: () => router.push("/admin/coupons"),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !coupon) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center space-y-4">
          <h1 className="text-2xl font-bold text-gray-900">Coupon Not Found</h1>
          <p className="text-sm text-gray-500">
            We couldn&apos;t load this coupon. It may have been deleted or the
            ID is invalid.
          </p>
          <div className="pt-2">
            <Link href="/admin/coupons">
              <Button variant="outline" className="inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Coupons
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="max-w-6xl mx-auto mb-6">
        <Link
          href="/admin/coupons"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Coupons
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">
          Edit Coupon · {coupon.code}
        </h1>
        <p className="text-gray-500 mt-1">
          Update discount rules, limits, expiry, and applicability.
        </p>
      </div>

      <CouponForm
        key={coupon._id}
        initialData={coupon}
        categories={categories}
        products={products}
        onSubmit={handleSubmit}
        isLoading={isPending}
      />
    </div>
  );
}
