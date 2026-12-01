"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserX,
  DollarSign,
  Search,
  Eye,
  Mail,
  Phone,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from "lucide-react";
import { Button, Loader, Modal, Pagination } from "@/components/ui";
import {
  useAdminCustomers,
  useUpdateCustomerStatus,
} from "@/hooks/Customers/useCustomers";
import { CustomerListItem } from "@/services/customers";
import { cn } from "@/lib/utils";

function getFullName(c: Pick<CustomerListItem, "firstname" | "lastname" | "email">) {
  const name = [c.firstname, c.lastname].filter(Boolean).join(" ").trim();
  return name || c.email;
}

function getInitials(c: Pick<CustomerListItem, "firstname" | "lastname" | "email">) {
  const f = c.firstname?.trim()?.[0] || "";
  const l = c.lastname?.trim()?.[0] || "";
  if (f || l) return `${f}${l}`.toUpperCase();
  return (c.email?.[0] || "C").toUpperCase();
}

export default function AdminCustomersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "blocked">("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "spending" | "orders">(
    "newest",
  );
  const [statusTarget, setStatusTarget] = useState<{
    id: string;
    name: string;
    nextStatus: "active" | "blocked";
  } | null>(null);

  const { data, isLoading, isFetching, refetch } = useAdminCustomers({
    page,
    limit: 10,
    search: search.trim() || undefined,
    status,
    sort,
  });

  const { mutate: updateCustomerStatus, isPending: isUpdatingStatus } =
    useUpdateCustomerStatus();

  const summary = data?.summary;
  const customers: CustomerListItem[] = data?.data || [];
  const total = data?.total || 0;

  const handleConfirmStatusChange = () => {
    if (!statusTarget) return;
    updateCustomerStatus(
      { id: statusTarget.id, status: statusTarget.nextStatus },
      {
        onSuccess: () => setStatusTarget(null),
      },
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customers</h1>
          <p className="text-gray-500 mt-1">
            View customer profiles, order history, total spending, addresses,
            and manage account access.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2"
        >
          <RefreshCw className={cn("w-4 h-4", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Customers
              </p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {(summary?.totalCustomers ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500 text-white flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatus("active");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Active Accounts
              </p>
              <p className="text-3xl font-bold text-emerald-600 mt-2">
                {(summary?.activeCustomers ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatus("blocked");
            setPage(1);
          }}
          className={cn(
            "text-left bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all",
            (summary?.blockedCustomers ?? 0) > 0
              ? "border-rose-200"
              : "border-gray-100",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Blocked Accounts
              </p>
              <p className="text-3xl font-bold text-rose-600 mt-2">
                {(summary?.blockedCustomers ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-500 text-white flex items-center justify-center">
              <UserX className="w-5 h-5" />
            </div>
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Customer Spend
              </p>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                $
                {(summary?.totalCustomerRevenue ?? 0).toLocaleString(
                  undefined,
                  {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  },
                )}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search customers by name, email, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by account status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as "all" | "active" | "blocked");
            setPage(1);
          }}
          className="w-full md:w-44 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>

        <select
          aria-label="Sort customers"
          value={sort}
          onChange={(e) => {
            setSort(
              e.target.value as "newest" | "oldest" | "spending" | "orders",
            );
            setPage(1);
          }}
          className="w-full md:w-48 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="spending">Highest Spending</option>
          <option value="orders">Most Orders</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Customer</th>
                <th className="px-6 py-4 font-semibold">Contact</th>
                <th className="px-6 py-4 font-semibold">Orders</th>
                <th className="px-6 py-4 font-semibold">Total Spending</th>
                <th className="px-6 py-4 font-semibold">Account Status</th>
                <th className="px-6 py-4 font-semibold">Joined</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20">
                    <Loader size="md" />
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900">
                      No customers found
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Try adjusting your search query or account status filter.
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => {
                  const fullName = getFullName(customer);
                  const isBlocked = customer.status === "blocked";

                  return (
                    <tr
                      key={customer._id}
                      className="hover:bg-gray-50 transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <Link
                          href={`/admin/customers/${customer._id}`}
                          className="flex items-center gap-3.5"
                        >
                          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(customer)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-gray-900 group-hover:text-primary transition-colors truncate max-w-[190px]">
                              {fullName}
                            </p>
                            <div className="flex items-center gap-1 mt-0.5 text-xs">
                              {customer.isEmailVerified ? (
                                <span className="inline-flex items-center gap-0.5 text-emerald-600 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 text-gray-400">
                                  <XCircle className="w-3.5 h-3.5" />
                                  Unverified
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs text-gray-600 space-y-1">
                          <p className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {customer.email}
                            </span>
                          </p>
                          {customer.phone && (
                            <p className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span>{customer.phone}</span>
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-gray-900">
                          {customer.ordersCount}
                        </p>
                        {customer.lastOrderDate && (
                          <p className="text-xs text-gray-400">
                            Last:{" "}
                            {new Date(
                              customer.lastOrderDate,
                            ).toLocaleDateString()}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-gray-900">
                          ${(customer.totalSpending ?? 0).toFixed(2)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex px-2.5 py-1 rounded-full text-xs font-semibold",
                            isBlocked
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700",
                          )}
                        >
                          {isBlocked ? "Blocked" : "Active"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                        {new Date(customer.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link
                            href={`/admin/customers/${customer._id}`}
                            aria-label={`View profile for ${fullName}`}
                            title="View Customer Profile"
                            className="p-2 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-all"
                          >
                            <Eye className="w-5 h-5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setStatusTarget({
                                id: customer._id,
                                name: fullName,
                                nextStatus: isBlocked ? "active" : "blocked",
                              })
                            }
                            aria-label={
                              isBlocked
                                ? `Unblock ${fullName}`
                                : `Block ${fullName}`
                            }
                            title={
                              isBlocked ? "Unblock Customer" : "Block Customer"
                            }
                            className={cn(
                              "p-2 rounded-lg transition-all",
                              isBlocked
                                ? "text-gray-400 hover:text-emerald-600 hover:bg-emerald-50"
                                : "text-gray-400 hover:text-rose-600 hover:bg-rose-50",
                            )}
                          >
                            {isBlocked ? (
                              <UserCheck className="w-5 h-5" />
                            ) : (
                              <UserX className="w-5 h-5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {total > 10 && (
          <div className="p-6 border-t border-gray-100 bg-gray-50/30">
            <Pagination
              currentPage={page}
              totalItems={total}
              pageSize={10}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Block / Unblock Confirmation Modal */}
      {statusTarget && (
        <Modal
          isOpen={Boolean(statusTarget)}
          onClose={() => setStatusTarget(null)}
          title={
            statusTarget.nextStatus === "blocked"
              ? "Block Customer Account"
              : "Unblock Customer Account"
          }
        >
          <div className="space-y-5">
            <p className="text-sm text-gray-600 leading-relaxed">
              {statusTarget.nextStatus === "blocked" ? (
                <>
                  Are you sure you want to block{" "}
                  <strong className="text-gray-900">{statusTarget.name}</strong>
                  ? Their active sessions will be revoked and they won&apos;t be
                  able to sign in until unblocked.
                </>
              ) : (
                <>
                  Restore account access for{" "}
                  <strong className="text-gray-900">{statusTarget.name}</strong>
                  ? They will be able to sign in and place orders again.
                </>
              )}
            </p>
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              <Button
                variant="outline"
                onClick={() => setStatusTarget(null)}
                disabled={isUpdatingStatus}
              >
                Cancel
              </Button>
              <Button
                variant={
                  statusTarget.nextStatus === "blocked" ? "danger" : "primary"
                }
                onClick={handleConfirmStatusChange}
                isLoading={isUpdatingStatus}
              >
                {statusTarget.nextStatus === "blocked"
                  ? "Block Customer"
                  : "Unblock Customer"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
