import http from "./http";
import { User } from "@/types";

export interface UsersResponse {
  data: {
    success: boolean;
    users: User[];
  };
}

export interface UserResponse {
  data: {
    success: boolean;
    user: User;
  };
}

export interface UpdateUserPayload {
  firstname?: string;
  lastname?: string;
  email?: string;
  role?: "admin" | "user";
  status?: "active" | "blocked";
  isEmailVerified?: boolean;
}

export const usersService = {
  // Get all users (admin only)
  async getUsers() {
    const response = await http.get<UsersResponse>("/users");
    return response.data;
  },

  // Get user by id
  async getUser(id: string) {
    const response = await http.get<UserResponse>(`/users/${id}`);
    return response.data;
  },

  // Update user by id (admin only)
  async updateUser(id: string, payload: UpdateUserPayload) {
    const response = await http.patch<UserResponse>(`/users/${id}`, payload);
    return response.data;
  },
};
