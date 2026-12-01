"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  dashboardService,
  DashboardOverviewParams,
} from "@/services/dashboard";

export function useDashboardOverview(params?: DashboardOverviewParams) {
  const period = params?.period ?? "monthly";
  const lowStockThreshold = params?.lowStockThreshold;

  return useQuery({
    queryKey: ["admin-dashboard", period, lowStockThreshold],
    queryFn: async () => {
      const response = await dashboardService.getOverview({
        period,
        lowStockThreshold,
      });
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60, // 1 minute
  });
}
