"use client";

import React, { useState } from "react";
import {
  Search,
  Shield,
  ShieldAlert,
  UserX,
  UserCheck,
  Mail,
  Phone,
  Calendar,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { useUsers, useUpdateUser } from "@/hooks/Users/useUsers";
import { useAuthStore } from "@/stores/authStore";
import { Button, Badge, Loader, Modal } from "@/components/ui";

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const loggedInUser = useAuthStore((s) => s.user);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    userId: string;
    userName: string;
    actionType: "role" | "status";
    targetValue: string;
  } | null>(null);

  const { data: users = [], isLoading } = useUsers();
  const { mutate: updateUser, isPending: isUpdating } = useUpdateUser();

  const handleToggleRole = (
    userId: string,
    currentRole: string,
    userName: string
  ) => {
    const nextRole = currentRole === "admin" ? "user" : "admin";
    setConfirmModal({
      isOpen: true,
      userId,
      userName,
      actionType: "role",
      targetValue: nextRole,
    });
  };

  const handleToggleStatus = (
    userId: string,
    currentStatus: string,
    userName: string
  ) => {
    const nextStatus = currentStatus === "active" ? "blocked" : "active";
    setConfirmModal({
      isOpen: true,
      userId,
      userName,
      actionType: "status",
      targetValue: nextStatus,
    });
  };

  const handleConfirmAction = () => {
    if (!confirmModal) return;
    const { userId, actionType, targetValue } = confirmModal;

    const payload =
      actionType === "role"
        ? { role: targetValue as "admin" | "user" }
        : { status: targetValue as "active" | "blocked" };

    updateUser(
      { id: userId, payload },
      {
        onSuccess: () => {
          setConfirmModal(null);
        },
      }
    );
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch (e) {
      return "N/A";
    }
  };

  // Filter users based on search query, role filter, status filter
  const filteredUsers = users.filter((u) => {
    const firstname = u.firstname || "";
    const lastname = u.lastname || "";
    const fullName = `${firstname} ${lastname}`.toLowerCase();
    const email = (u.email || "").toLowerCase();
    const query = search.toLowerCase();

    const matchesSearch = fullName.includes(query) || email.includes(query);
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesStatus = statusFilter === "all" || u.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Users</h1>
          <p className="text-gray-500 mt-1">
            Manage your store's registered customers, roles, and account access.
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 items-center">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search users by name or email..."
            className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-primary/20 transition-all text-sm text-gray-800"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Filters */}
        <div className="flex gap-3 w-full md:w-auto">
          <select
            className="flex-1 md:flex-none px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-primary/20 transition-all font-medium text-sm text-gray-700 outline-none"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            <option value="admin">Admins</option>
            <option value="user">Users</option>
          </select>

          <select
            className="flex-1 md:flex-none px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-primary/20 transition-all font-medium text-sm text-gray-700 outline-none"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 text-gray-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">User</th>
                <th className="px-6 py-4 font-semibold">Contact</th>
                <th className="px-6 py-4 font-semibold">Role</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Joined Date</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20">
                    <Loader size="md" />
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-gray-500 text-sm"
                  >
                    No users found matching the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const id = user._id || user.id;
                  const isSelf =
                    user.email === loggedInUser?.email ||
                    id === loggedInUser?.id;

                  const initials = `${user.firstname?.charAt(0) || ""}${
                    user.lastname?.charAt(0) || ""
                  }`.toUpperCase();

                  return (
                    <tr
                      key={id}
                      className="hover:bg-gray-50/70 transition-colors group"
                    >
                      {/* Name & Avatar */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm tracking-wider">
                            {initials || "U"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 group-hover:text-primary transition-colors">
                                {user.firstname} {user.lastname}
                              </span>
                              {isSelf && (
                                <Badge variant="info" className="text-[10px] py-0.5 px-1.5">
                                  You
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              {user.isEmailVerified ? (
                                <span className="flex items-center text-xs text-green-600 font-medium">
                                  <CheckCircle className="w-3.5 h-3.5 mr-0.5" />
                                  Verified
                                </span>
                              ) : (
                                <span className="flex items-center text-xs text-gray-400 font-medium">
                                  <XCircle className="w-3.5 h-3.5 mr-0.5" />
                                  Unverified
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-sm text-gray-600">
                          <span className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-gray-400" />
                            {user.email}
                          </span>
                          {user.phone && (
                            <span className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-gray-400" />
                              {user.phone}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">
                        <Badge variant={user.role === "admin" ? "primary" : "info"}>
                          {user.role === "admin" ? "Admin" : "User"}
                        </Badge>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <Badge variant={user.status === "active" ? "success" : "error"}>
                          {user.status === "active" ? "Active" : "Blocked"}
                        </Badge>
                      </td>

                      {/* Joined Date */}
                      <td className="px-6 py-4">
                        <span className="flex items-center gap-1.5 text-sm text-gray-600">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          {formatDate(user.createdAt)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          {/* Role Toggle Button */}
                          <button
                            onClick={() =>
                              handleToggleRole(
                                id,
                                user.role || "user",
                                `${user.firstname} ${user.lastname}`
                              )
                            }
                            disabled={isSelf}
                            className={`p-2 rounded-lg transition-all ${
                              isSelf
                                ? "text-gray-200 cursor-not-allowed"
                                : "text-gray-400 hover:text-primary hover:bg-primary/5"
                            }`}
                            title={
                              user.role === "admin"
                                ? "Demote to User"
                                : "Promote to Admin"
                            }
                          >
                            {user.role === "admin" ? (
                              <ShieldAlert className="w-5 h-5" />
                            ) : (
                              <Shield className="w-5 h-5" />
                            )}
                          </button>

                          {/* Status Toggle Button */}
                          <button
                            onClick={() =>
                              handleToggleStatus(
                                id,
                                user.status || "active",
                                `${user.firstname} ${user.lastname}`
                              )
                            }
                            disabled={isSelf}
                            className={`p-2 rounded-lg transition-all ${
                              isSelf
                                ? "text-gray-200 cursor-not-allowed"
                                : user.status === "active"
                                ? "text-gray-400 hover:text-red-500 hover:bg-red-50"
                                : "text-gray-400 hover:text-green-500 hover:bg-green-50"
                            }`}
                            title={
                              user.status === "active"
                                ? "Block User"
                                : "Activate User"
                            }
                          >
                            {user.status === "active" ? (
                              <UserX className="w-5 h-5" />
                            ) : (
                              <UserCheck className="w-5 h-5" />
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
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <Modal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal(null)}
          title={
            confirmModal.actionType === "role" ? "Change User Role" : "Change User Status"
          }
        >
          <div className="space-y-6">
            <p className="text-gray-600 text-sm leading-relaxed">
              Are you sure you want to change{" "}
              <strong className="text-gray-900">{confirmModal.userName}</strong>
              's{" "}
              {confirmModal.actionType === "role" ? (
                <>
                  role to <span className="font-semibold text-primary">{confirmModal.targetValue}</span>
                </>
              ) : (
                <>
                  status to{" "}
                  <span
                    className={`font-semibold ${
                      confirmModal.targetValue === "active" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {confirmModal.targetValue}
                  </span>
                </>
              )}
              ?
            </p>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setConfirmModal(null)}
                className="flex-1 rounded-2xl"
                disabled={isUpdating}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirmAction}
                isLoading={isUpdating}
                className={`flex-1 rounded-2xl ${
                  confirmModal.actionType === "status" && confirmModal.targetValue === "blocked"
                    ? "bg-red-600 hover:bg-red-700 border-red-600 hover:border-red-700"
                    : "bg-primary hover:bg-primary-dark border-primary"
                }`}
              >
                Confirm
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
