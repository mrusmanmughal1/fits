"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { toast } from "react-hot-toast";
import {
  AdjustStockPayload,
  InventoryQuery,
  inventoryService,
  MovementReportQuery,
  StockMovementsQuery,
} from "@/services/inventory";

export function useAdminInventory(query?: InventoryQuery) {
  return useQuery({
    queryKey: ["admin-inventory", query],
    queryFn: async () => {
      const response = await inventoryService.getOverview(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useStockMovements(query?: StockMovementsQuery) {
  return useQuery({
    queryKey: ["admin-inventory-movements", query],
    queryFn: async () => {
      const response = await inventoryService.getMovements(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useInventoryReport(query?: MovementReportQuery) {
  return useQuery({
    queryKey: ["admin-inventory-report", query],
    queryFn: async () => {
      const response = await inventoryService.getMovementReport(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useAdjustStock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdjustStockPayload) =>
      inventoryService.adjustStock(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-inventory-movements"],
      });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory-report"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Stock updated successfully");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Failed to adjust stock");
    },
  });
}

export function useUpdateMinThreshold() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      minStockThreshold,
    }: {
      productId: string;
      minStockThreshold: number;
    }) => inventoryService.updateMinThreshold(productId, minStockThreshold),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Minimum stock threshold updated");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to update threshold",
      );
    },
  });
}

export function useExportInventoryReport() {
  return useMutation({
    mutationFn: async (query?: MovementReportQuery) => {
      const blob = await inventoryService.exportMovementReportCsv(query);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `inventory-movements-${dateStamp}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    onSuccess: () => {
      toast.success("Inventory movement report exported (.csv)");
    },
    onError: () => {
      toast.error("Failed to export inventory report");
    },
  });
}
