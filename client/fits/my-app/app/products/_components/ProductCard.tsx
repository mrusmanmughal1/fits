"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Product } from "@/types";
import { Badge, Button } from "@/components/ui";
import { isEmoji } from "@/lib/utils";
import { StarRating } from "../../../components/features/StarRating";
import { CompareButton } from "@/components/features/CompareButton";
import { Maximize, Heart } from "lucide-react";

export interface ProductCardProps extends Omit<
  Product,
  "category" | "description" | "inStock" | "_id"
> {
  onAddToCart?: () => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  id,
  name,
  price,
  salePrice,
  images,
  imageAlt,
  badge,
  badgeVariant = "primary",
  averageRating,
  reviewCount,
  colors,
  onAddToCart,
  className = "",
}) => {
  const hasSale = salePrice !== undefined && salePrice < price;
  const displayPrice = hasSale ? salePrice : price;
  const originalPrice = hasSale ? price : undefined;
  const PrimaryImage = images?.[0];
  const SecondaryImage = images?.[1];

  const handleAddToCart = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToCart?.();
  };

  return (
    <div className={`product-card group ${className}`.trim()}>
      <Link href={`/products/${id}`} className="block">
        <div className="relative group/image rounded-md bg-gray-50/50">
          {PrimaryImage && (
            <div className="overflow-hidden h-64 relative rounded-md p-4">
              <Image
                src={PrimaryImage}
                alt={imageAlt || name}
                className={`object-contain p-4 transition-opacity duration-500 ease-in-out ${SecondaryImage ? 'group-hover/image:opacity-0' : ''}`}
                fill
              />
              {SecondaryImage && (
                <Image
                  src={SecondaryImage}
                  alt={`${imageAlt || name} alternate`}
                  className="object-contain p-4 absolute inset-0 opacity-0 group-hover/image:opacity-100 transition-opacity duration-500 ease-in-out"
                  fill
                />
              )}
            </div>
          )}
          {badge && (
            <Badge variant={badgeVariant} className="absolute top-2 left-2 z-10">
              {badge}
            </Badge>
          )}

          {/* Action buttons on hover */}
          <div className="absolute top-2 right-2 flex flex-col gap-2 translate-x-8 opacity-0 group-hover/image:translate-x-0 group-hover/image:opacity-100 transition-all duration-300 z-10">
            <button 
              className="bg-white p-2.5 rounded-full shadow-md hover:bg-primary hover:text-white transition-colors group/btn"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
            >
              <Maximize size={16} className="text-gray-600 group-hover/btn:text-white transition-colors" />
            </button>
            <button 
              className="bg-white p-2.5 rounded-full shadow-md hover:bg-primary hover:text-white transition-colors group/btn"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
            >
              <Heart size={16} className="text-gray-600 group-hover/btn:text-white transition-colors" />
            </button>
            <CompareButton
              variant="icon"
              product={{
                id,
                name,
                price,
                salePrice,
                image: PrimaryImage,
              }}
            />
          </div>
        </div>
        <div className="product-info pb-2 pt-4">
          {colors && colors.length > 0 && (
            <div className="flex items-center justify-center gap-2 mb-3">
              {colors.map((color, index) => (
                <div 
                  key={index} 
                  className="w-4 h-4 rounded-full border border-gray-200" 
                  style={{ backgroundColor: color.value || color.name }}
                  title={color.name}
                />
              ))}
            </div>
          )}
          <h3 className="product-title h-10 group-hover:text-primary transition-colors mb-1 text-center font-medium">
            {name}
          </h3>
          {averageRating !== undefined &&
            reviewCount !== undefined &&
            reviewCount > 0 && (
              <div className="flex items-center justify-center gap-1 mb-2">
                <StarRating rating={Math.round(averageRating)} size="sm" />
                <span className="text-xs text-gray-500">({reviewCount})</span>
              </div>
            )}
          <div className="flex items-center justify-center gap-2">
            {originalPrice && (
              <span className="product-price-original">
                ${originalPrice.toFixed(2)}
              </span>
            )}
            <span className={hasSale ? "product-price-sale" : "product-price"}>
              ${displayPrice?.toFixed(2)}
            </span>
          </div>
        </div>
      </Link>
      <div className="px-4 pb-4">
        {onAddToCart && (
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAddToCart();
            }}
            className="w-full"
          >
            Add to Cart
          </Button>
        )}
      </div>
    </div>
  );
};
