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
  AdminCustomersQuery,
  customersService,
} from "@/services/customers";

export function useAdminCustomers(query?: AdminCustomersQuery) {
  return useQuery({
    queryKey: ["admin-customers", query],
    queryFn: async () => {
      const response = await customersService.getAdminCustomers(query);
      return response.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
  });
}

export function useAdminCustomer(id: string) {
  return useQuery({
    queryKey: ["admin-customer", id],
    queryFn: async () => {
      const response = await customersService.getAdminCustomerById(id);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useUpdateCustomerStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "active" | "blocked";
    }) => customersService.updateCustomerStatus(id, status),
    onSuccess: (res, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
      queryClient.invalidateQueries({ queryKey: ["admin-customer", id] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success(res.message || "Customer status updated");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Failed to update customer status",
      );
    },
  });
}
