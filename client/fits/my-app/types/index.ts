// Shared TypeScript types and interfaces
import { StaticImageData } from "next/image";

export interface Product {
  id: string;
  _id: string;
  name: string;
  slug?: string;
  price: number;
  salePrice?: number;
  discountPrice?: number;
  costPrice?: number;
  stock?: number;
  minStockThreshold?: number;
  images?: string[];
  imageAlt?: string;
  badge?: string;
  badgeVariant?: "primary" | "success" | "error" | "sale";
  description?: string;
  category?: string;
  inStock?: boolean;
  brand?: string | { _id: string; name: string; logo?: string };
  reference?: string;
  condition?: string;
  rating?: number;
  specifications?: { _id?: string; key: string; value: string }[];
  features?: string[];
  isFeatured?: boolean;
  status?: "Draft" | "Published" | "Archived" | "Active";
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  colors?: { name: string; value: string }[];
  sizes?: string[];
  dimensions?: string[];
}

export interface BlogPost {
  id: string;
  title: string;
  date: string;
  image: string;
  excerpt?: string;
  slug?: string;
}

export interface Feature {
  icon: string;
  title: string;
  description: string;
}

export interface Category {
  id: string;
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface User {
  id: string;
  _id?: string;
  firstname?: string;
  lastname?: string;
  name?: string;
  email: string;
  avatar?: string;
  phone?: string;
  role?: "admin" | "user";
  status?: "active" | "blocked";
  isEmailVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
  lastLogin?: string;
}

// Button variants
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "success"
  | "warning"
  | "disabled";
export type ButtonSize = "sm" | "md" | "lg";

// Badge variants
export type BadgeVariant =
  | "primary"
  | "success"
  | "error"
  | "sale"
  | "warning"
  | "info";
