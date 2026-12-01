"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProductForm } from "@/components/admin/ProductForm";
import { Button, Loader } from "@/components/ui";
import { useProduct, useUpdateProduct } from "@/hooks/Products/useProducts";
import { useBrands } from "@/hooks/Brands/useBrands";
import { useCategories } from "@/hooks/Categories/useCategories";
import { CreateProductPayload } from "@/services/products";
import { Brand } from "@/services/brands";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id || "";

  const {
    data: product,
    isLoading: isLoadingProduct,
    isError,
  } = useProduct(id);
  const { data: brandsResponse } = useBrands();
  const { data: categoriesData } = useCategories();
  const { mutate: updateProduct, isPending: isUpdating } = useUpdateProduct();

  const categories = useMemo<string[]>(() => {
    return Array.isArray(categoriesData) ? (categoriesData as string[]) : [];
  }, [categoriesData]);

  const brandsList = useMemo<Brand[]>(() => {
    const rawList: Brand[] = Array.isArray(brandsResponse)
      ? brandsResponse
      : (brandsResponse as { data?: Brand[] } | undefined)?.data || [];

    if (
      product?.brand &&
      typeof product.brand === "object" &&
      product.brand._id &&
      !rawList.some((b) => b._id === (product.brand as { _id: string })._id)
    ) {
      return [
        ...rawList,
        {
          _id: product.brand._id,
          name: product.brand.name,
          logo: product.brand.logo,
          isActive: true,
        },
      ];
    }

    return rawList;
  }, [brandsResponse, product]);

  const initialData = useMemo<Partial<CreateProductPayload> | undefined>(() => {
    if (!product) return undefined;

    const brandId =
      product.brand && typeof product.brand === "object"
        ? product.brand._id
        : product.brand || "";

    return {
      name: product.name || "",
      slug: product.slug || "",
      description: product.description || "",
      brand: brandId,
      category: product.category || "",
      price: product.price ?? 0,
      discountPrice: product.discountPrice,
      costPrice: product.costPrice ?? 0,
      stock: product.stock ?? 0,
      minStockThreshold: product.minStockThreshold ?? 10,
      images: product.images && product.images.length > 0 ? product.images : [""],
      specifications:
        product.specifications && product.specifications.length > 0
          ? product.specifications.map((spec) => ({
              key: spec.key || "",
              value: spec.value || "",
            }))
          : [{ key: "", value: "" }],
      features:
        product.features && product.features.length > 0 ? product.features : [""],
      isFeatured: Boolean(product.isFeatured),
      status:
        product.status === "Active"
          ? "Published"
          : product.status || "Published",
      seo: {
        metaTitle: product.seo?.metaTitle || "",
        metaDescription: product.seo?.metaDescription || "",
      },
    };
  }, [product]);

  const handleSubmit = (data: CreateProductPayload) => {
    if (!id) return;
    updateProduct(
      { id, payload: data },
      {
        onSuccess: () => {
          router.push("/admin/products");
        },
      },
    );
  };

  if (isLoadingProduct) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="md" />
      </div>
    );
  }

  if (isError || !product || !initialData) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10 text-center space-y-4">
          <h1 className="text-2xl font-bold text-gray-900">
            Product Not Found
          </h1>
          <p className="text-gray-500">
            We couldn&apos;t load this product. It may have been deleted or the
            ID is invalid.
          </p>
          <div className="pt-2">
            <Link href="/admin/products">
              <Button variant="outline" className="inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Products
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">Edit Product</h1>
        <p className="text-gray-500 mt-2">
          Update details, media, specifications, and inventory for{" "}
          <span className="font-medium text-gray-700">{product.name}</span>.
        </p>
      </div>

      <ProductForm
        key={product._id || id}
        initialData={initialData}
        onSubmit={handleSubmit}
        isLoading={isUpdating}
        brands={brandsList}
        categories={categories}
      />
    </div>
  );
}
