"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { ReportsQuery, reportsService } from "@/services/reports";

export function useAdminReports(query?: ReportsQuery) {
  return useQuery({
    queryKey: ["admin-reports", query],
    queryFn: async () => {
      const response = await reportsService.getReports(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60,
  });
}

export function useExportReportsExcel() {
  return useMutation({
    mutationFn: async (query?: ReportsQuery) => {
      const blob = await reportsService.exportExcel(query);
      const stamp = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fits-business-report-${stamp}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    onSuccess: () => {
      toast.success("Business report exported to Excel (.xls)");
    },
    onError: () => {
      toast.error("Failed to export Excel report");
    },
  });
}
