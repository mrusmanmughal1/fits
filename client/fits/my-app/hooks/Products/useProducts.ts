"use client";

import {
  keepPreviousData,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";
import {
  productsService,
  ProductQuery,
  CreateProductPayload,
  BulkUpdateProductsPayload,
  BulkImportProductRow,
} from "@/services/products";
import { toast } from "react-hot-toast";

export function useProducts(params?: ProductQuery) {
  return useQuery({
    queryKey: ["products", params],
    queryFn: async () => {
      const response = await productsService.getProducts(params);
      return response.data;
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
}

export function useProductQuickSearch(query: string, limit = 6) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ["products-quick-search", trimmed, limit],
    queryFn: async ({ signal }) => {
      const response = await productsService.searchProductsQuick(
        trimmed,
        limit,
        signal,
      );
      return response.data;
    },
    enabled: trimmed.length >= 1,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60, // Cache search terms for 1 minute
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: async () => {
      const response = await productsService.getProduct(id);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateProductPayload) =>
      productsService.createProduct(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success("Product created successfully");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to create product");
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateProductPayload>;
    }) => productsService.updateProduct(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success("Product updated successfully");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to update product");
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => productsService.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success("Product deleted successfully");
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error.response?.data?.message || "Failed to delete product");
    },
  });
}

export function useBulkUpdateProducts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: BulkUpdateProductsPayload) =>
      productsService.bulkUpdateProducts(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Products updated successfully");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to bulk update products",
      );
    },
  });
}

export function useBulkImportProducts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (products: BulkImportProductRow[]) =>
      productsService.bulkImportProducts(products),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["brands"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Products imported successfully");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to import products",
      );
    },
  });
}

export function useExportProducts() {
  return useMutation({
    mutationFn: async ({
      format,
      query,
    }: {
      format: "csv" | "excel";
      query?: Pick<ProductQuery, "search" | "status" | "category" | "brand">;
    }) => {
      const blob = await productsService.exportProducts(format, query);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const ext = format === "excel" ? "xls" : "csv";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `products-${dateStamp}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return format;
    },
    onSuccess: (format) => {
      toast.success(
        `Exported products as ${format === "excel" ? "Excel (.xls)" : "CSV (.csv)"}`,
      );
    },
    onError: () => {
      toast.error("Failed to export products");
    },
  });
}
