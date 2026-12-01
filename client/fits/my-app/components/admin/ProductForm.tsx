"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Image as ImageIcon,
  PlusCircle,
  Check,
  X,
  LayoutGrid,
  FileText,
  Settings,
  Tag,
  Globe,
  Sparkles,
} from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { CreateProductPayload, ProductStatus } from "@/services/products";
import { Brand } from "@/services/brands";
import { Category } from "@/types";
import { cn } from "@/lib/utils";

interface ProductFormProps {
  initialData?: Partial<CreateProductPayload>;
  onSubmit: (data: CreateProductPayload) => void;
  isLoading?: boolean;
  brands: Brand[] | { data?: Brand[] };
  categories: string[];
}

export const ProductForm: React.FC<ProductFormProps> = ({
  initialData,
  onSubmit,
  isLoading,
  brands,
  categories,
}) => {
  const brandsList: Brand[] = Array.isArray(brands)
    ? brands
    : brands?.data || [];

  const normalizedInitialStatus: ProductStatus =
    (initialData?.status as string) === "Active"
      ? "Published"
      : initialData?.status || "Published";

  const [formData, setFormData] = useState<Partial<CreateProductPayload>>(() => ({
    name: "",
    slug: "",
    description: "",
    brand: "",
    category: "",
    price: 0,
    discountPrice: undefined,
    costPrice: 0,
    stock: 0,
    minStockThreshold: 10,
    isFeatured: false,
    ...initialData,
    status: normalizedInitialStatus,
    seo: {
      metaTitle: initialData?.seo?.metaTitle || "",
      metaDescription: initialData?.seo?.metaDescription || "",
    },
    images:
      initialData?.images && initialData.images.length > 0
        ? initialData.images
        : [""],
    specifications:
      initialData?.specifications && initialData.specifications.length > 0
        ? initialData.specifications
        : [{ key: "", value: "" }],
    features:
      initialData?.features && initialData.features.length > 0
        ? initialData.features
        : [""],
  }));

  const [activeTab, setActiveTab] = useState<
    "general" | "details" | "media" | "inventory" | "seo"
  >("general");

  // Auto-slug generation (only when creating a new product)
  useEffect(() => {
    if (!initialData && formData.name) {
      const slug = formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setFormData((prev) => ({ ...prev, slug }));
    }
  }, [formData.name, initialData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value, type } = e.target;
    const val =
      type === "number" ? (value === "" ? undefined : parseFloat(value)) : value;
    setFormData((prev) => ({ ...prev, [name]: val }));
  };

  const handleArrayChange = (
    index: number,
    value: string,
    field: "images" | "features",
  ) => {
    const newArr = [...(formData[field] || [])];
    newArr[index] = value;
    setFormData((prev) => ({ ...prev, [field]: newArr }));
  };

  const addArrayItem = (field: "images" | "features") => {
    setFormData((prev) => ({ ...prev, [field]: [...(prev[field] || []), ""] }));
  };

  const removeArrayItem = (index: number, field: "images" | "features") => {
    const newArr = [...(formData[field] || [])];
    newArr.splice(index, 1);
    setFormData((prev) => ({ ...prev, [field]: newArr }));
  };

  const handleSpecChange = (
    index: number,
    field: "key" | "value",
    value: string,
  ) => {
    const newSpecs = [...(formData.specifications || [])];
    newSpecs[index] = { ...newSpecs[index], [field]: value };
    setFormData((prev) => ({ ...prev, specifications: newSpecs }));
  };

  const addSpec = () => {
    setFormData((prev) => ({
      ...prev,
      specifications: [...(prev.specifications || []), { key: "", value: "" }],
    }));
  };

  const removeSpec = (index: number) => {
    const newSpecs = [...(formData.specifications || [])];
    newSpecs.splice(index, 1);
    setFormData((prev) => ({ ...prev, specifications: newSpecs }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanedImages = (formData.images || [])
      .map((url) => url.trim())
      .filter(Boolean);

    const cleanedFeatures = (formData.features || [])
      .map((feat) => feat.trim())
      .filter(Boolean);

    const cleanedSpecs = (formData.specifications || [])
      .map((spec) => ({
        key: (spec.key || "").trim(),
        value: (spec.value || "").trim(),
      }))
      .filter((spec) => spec.key && spec.value);

    const payload: CreateProductPayload = {
      name: (formData.name || "").trim(),
      description: (formData.description || "").trim(),
      brand: formData.brand || "",
      category: formData.category || "",
      price: Number(formData.price ?? 0),
      costPrice: Number(formData.costPrice ?? 0),
      stock: Number(formData.stock ?? 0),
      minStockThreshold: Number(formData.minStockThreshold ?? 10),
      images: cleanedImages,
      specifications: cleanedSpecs,
      features: cleanedFeatures,
      isFeatured: Boolean(formData.isFeatured),
      status: formData.status || "Published",
    };

    if (formData.slug?.trim()) {
      payload.slug = formData.slug.trim();
    }

    const metaTitle = formData.seo?.metaTitle?.trim();
    const metaDescription = formData.seo?.metaDescription?.trim();
    if (metaTitle || metaDescription) {
      payload.seo = {
        ...(metaTitle ? { metaTitle } : {}),
        ...(metaDescription ? { metaDescription } : {}),
      };
    }

    if (
      formData.discountPrice !== undefined &&
      !Number.isNaN(formData.discountPrice)
    ) {
      payload.discountPrice = Number(formData.discountPrice);
    }

    onSubmit(payload);
  };

  const generateSlugFromName = () => {
    if (!formData.name) return;
    const slug = formData.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    setFormData((prev) => ({ ...prev, slug }));
  };

  const handleSeoChange = (
    field: "metaTitle" | "metaDescription",
    value: string,
  ) => {
    setFormData((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [field]: value,
      },
    }));
  };

  const categoryOptions = Array.from(
    new Set([
      ...(categories || []),
      ...(formData.category ? [formData.category] : []),
    ]),
  ).map((c) => ({ label: c, value: c }));

  const tabs = [
    { id: "general", label: "General Info", icon: FileText },
    { id: "details", label: "Specifications", icon: Settings },
    { id: "media", label: "Media", icon: ImageIcon },
    { id: "inventory", label: "Inventory & Status", icon: Tag },
    { id: "seo", label: "SEO", icon: Globe },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {initialData ? "Edit Product" : "Add New Product"}
          </h2>
          <p className="text-sm text-gray-500">
            Fill in the details to list your product in the store.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            type="button"
            onClick={() => window.history.back()}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {initialData ? "Update Product" : "Create Product"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Navigation */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2 space-y-1 sticky top-8">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
                    activeTab === tab.id
                      ? "bg-primary/10 text-primary"
                      : "text-gray-500 hover:bg-gray-50 hover:text-gray-900",
                  )}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Sections */}
        <div className="lg:col-span-3 space-y-8">
          {activeTab === "general" && (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Product Name"
                  name="name"
                  value={formData.name || ""}
                  onChange={handleChange}
                  placeholder="e.g. iPhone 15 Pro Max"
                  required
                />
                <Input
                  label="Slug"
                  name="slug"
                  value={formData.slug || ""}
                  onChange={handleChange}
                  placeholder="iphone-15-pro-max"
                />
              </div>

              <Textarea
                label="Description"
                name="description"
                value={formData.description || ""}
                onChange={handleChange}
                placeholder="Enter a detailed product description..."
                required
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Select
                  label="Category"
                  name="category"
                  value={formData.category || ""}
                  onChange={handleChange}
                  options={categoryOptions}
                  required
                />
                <Select
                  label="Brand"
                  name="brand"
                  value={formData.brand || ""}
                  onChange={handleChange}
                  options={brandsList.map((b) => ({
                    label: b.name,
                    value: b._id,
                  }))}
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isFeatured"
                  name="isFeatured"
                  checked={Boolean(formData.isFeatured)}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      isFeatured: e.target.checked,
                    }))
                  }
                  className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary"
                />
                <label
                  htmlFor="isFeatured"
                  className="text-sm font-medium text-gray-700"
                >
                  Feature this product on the homepage
                </label>
              </div>
            </div>
          )}

          {activeTab === "details" && (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-8 animate-in fade-in slide-in-from-bottom-4">
              {/* Specifications */}
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold text-gray-900">
                    Technical Specifications
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addSpec}
                    type="button"
                  >
                    <Plus className="w-4 h-4 mr-2" /> Add Spec
                  </Button>
                </div>
                <div className="space-y-4">
                  {formData.specifications?.map((spec, index) => (
                    <div
                      key={index}
                      className="flex gap-4 items-end bg-gray-50 p-4 rounded-xl"
                    >
                      <div className="flex-1">
                        <Input
                          label={index === 0 ? "Key" : ""}
                          value={spec.key}
                          onChange={(e) =>
                            handleSpecChange(index, "key", e.target.value)
                          }
                          placeholder="e.g. Color"
                        />
                      </div>
                      <div className="flex-1">
                        <Input
                          label={index === 0 ? "Value" : ""}
                          value={spec.value}
                          onChange={(e) =>
                            handleSpecChange(index, "value", e.target.value)
                          }
                          placeholder="e.g. Titanium"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSpec(index)}
                        className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors mb-0.5"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="h-px bg-gray-100" />

              {/* Features */}
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold text-gray-900">
                    Key Features
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addArrayItem("features")}
                    type="button"
                  >
                    <Plus className="w-4 h-4 mr-2" /> Add Feature
                  </Button>
                </div>
                <div className="space-y-4">
                  {formData.features?.map((feature, index) => (
                    <div key={index} className="flex gap-4 items-center">
                      <Input
                        value={feature}
                        onChange={(e) =>
                          handleArrayChange(index, e.target.value, "features")
                        }
                        placeholder="e.g. Water resistant up to 50m"
                      />
                      <button
                        type="button"
                        onClick={() => removeArrayItem(index, "features")}
                        className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "media" && (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">
                  Product Images
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addArrayItem("images")}
                  type="button"
                >
                  <Plus className="w-4 h-4 mr-2" /> Add Image URL
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {formData.images?.map((url, index) => (
                  <div
                    key={index}
                    className="bg-gray-50 p-6 rounded-2xl space-y-4"
                  >
                    <div className="flex gap-4 items-center">
                      <div className="flex-1">
                        <Input
                          label={`Image URL #${index + 1}`}
                          value={url}
                          onChange={(e) =>
                            handleArrayChange(index, e.target.value, "images")
                          }
                          placeholder="https://example.com/image.jpg"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeArrayItem(index, "images")}
                        className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors mt-6"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                    {url && (
                      <div className="relative w-40 h-40 rounded-xl overflow-hidden border border-gray-200 bg-white group">
                        <img
                          src={url}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-full object-contain"
                          onError={(e) =>
                            (e.currentTarget.src =
                              "https://placehold.co/400x400?text=Invalid+Image")
                          }
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "inventory" && (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Input
                  label="Price ($)"
                  name="price"
                  type="number"
                  step="any"
                  min={0}
                  value={formData.price ?? ""}
                  onChange={handleChange}
                  placeholder="0.00"
                  required
                />
                <Input
                  label="Discount Price ($)"
                  name="discountPrice"
                  type="number"
                  step="any"
                  min={0}
                  value={formData.discountPrice ?? ""}
                  onChange={handleChange}
                  placeholder="0.00"
                />
                <Input
                  label="Cost Price ($)"
                  name="costPrice"
                  type="number"
                  step="any"
                  min={0}
                  value={formData.costPrice ?? ""}
                  onChange={handleChange}
                  placeholder="0.00"
                />
              </div>

              {(formData.price ?? 0) > 0 && (formData.costPrice ?? 0) > 0 && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800">
                  <span>
                    Estimated Unit Profit:{" "}
                    <strong>
                      $
                      {(
                        Number(formData.price || 0) -
                        Number(formData.costPrice || 0)
                      ).toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Profit Margin:{" "}
                    <strong>
                      {(
                        ((Number(formData.price || 0) -
                          Number(formData.costPrice || 0)) /
                          Number(formData.price || 1)) *
                        100
                      ).toFixed(1)}
                      %
                    </strong>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Input
                  label="Stock Quantity"
                  name="stock"
                  type="number"
                  min={0}
                  value={formData.stock ?? ""}
                  onChange={handleChange}
                  placeholder="0"
                  required
                />
                <Input
                  label="Minimum Stock Threshold"
                  name="minStockThreshold"
                  type="number"
                  min={0}
                  value={formData.minStockThreshold ?? ""}
                  onChange={handleChange}
                  placeholder="10"
                />
                <Select
                  label="Status"
                  name="status"
                  value={formData.status || "Published"}
                  onChange={handleChange}
                  options={[
                    { label: "Published", value: "Published" },
                    { label: "Draft", value: "Draft" },
                    { label: "Archived", value: "Archived" },
                  ]}
                  required
                />
              </div>
            </div>
          )}

          {activeTab === "seo" && (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Search Engine Optimization (SEO)
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Customize how this product appears in search engine results
                  and product URLs.
                </p>
              </div>

              <div className="space-y-1">
                <Input
                  label="Meta Title"
                  name="metaTitle"
                  maxLength={160}
                  value={formData.seo?.metaTitle || ""}
                  onChange={(e) => handleSeoChange("metaTitle", e.target.value)}
                  placeholder={
                    formData.name
                      ? `${formData.name} | Fits`
                      : "e.g. Buy iPhone 15 Pro Max Online | Fits"
                  }
                />
                <div className="flex justify-between text-xs text-gray-400 px-1">
                  <span>Recommended length: 50–60 characters</span>
                  <span
                    className={cn(
                      (formData.seo?.metaTitle?.length || 0) > 60 &&
                        "text-amber-600 font-medium",
                    )}
                  >
                    {formData.seo?.metaTitle?.length || 0} / 60
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <Textarea
                  label="Meta Description"
                  name="metaDescription"
                  maxLength={320}
                  value={formData.seo?.metaDescription || ""}
                  onChange={(e) =>
                    handleSeoChange("metaDescription", e.target.value)
                  }
                  placeholder="Write a compelling summary to improve click-through rate from search engines..."
                />
                <div className="flex justify-between text-xs text-gray-400 px-1">
                  <span>Recommended length: 120–160 characters</span>
                  <span
                    className={cn(
                      (formData.seo?.metaDescription?.length || 0) > 160 &&
                        "text-amber-600 font-medium",
                    )}
                  >
                    {formData.seo?.metaDescription?.length || 0} / 160
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <Input
                    label="URL Slug"
                    name="slug"
                    value={formData.slug || ""}
                    onChange={handleChange}
                    placeholder="iphone-15-pro-max"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={generateSlugFromName}
                  className="flex items-center gap-2 shrink-0"
                >
                  <Sparkles className="w-4 h-4" /> Generate Slug
                </Button>
              </div>

              {/* Search Engine Preview */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-5 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Search Engine Listing Preview
                </p>
                <p className="text-xs text-emerald-700 truncate">
                  https://fits.store/products/
                  {formData.slug?.trim() || "product-slug"}
                </p>
                <p className="text-lg font-medium text-blue-700 leading-snug line-clamp-1">
                  {formData.seo?.metaTitle?.trim() ||
                    formData.name?.trim() ||
                    "Product Meta Title"}
                </p>
                <p className="text-sm text-gray-600 line-clamp-2">
                  {formData.seo?.metaDescription?.trim() ||
                    formData.description?.trim() ||
                    "Add a meta description to preview how this product will appear in Google search results."}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
};
