"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BatteryCharging, Eye, Heart, Loader2, ShieldCheck, ShoppingBag } from "lucide-react";
import { formatINR } from "@/lib/format";
import { useStore } from "./StoreProvider";

export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  ram: string;
  storage: string;
  color: string;
  conditionGrade: string;
  batteryHealth: number | null;
  mrp: number | null;
  sellingPrice: number;
  promoPrice: number | null;
  warrantyMonths: number;
  isVerified: boolean;
  isSampleData?: boolean;
  availableStock: number;
  discountPercent: number;
  brand: { name: string; slug: string };
  images: Array<{ url: string; altText?: string | null }>;
}

const CONDITION_STYLES: Record<string, string> = {
  "Like New": "bg-emerald-50 text-emerald-800 border-emerald-200",
  Excellent: "bg-sky-50 text-sky-800 border-sky-200",
  Good: "bg-amber-50 text-amber-800 border-amber-200",
  Fair: "bg-zinc-100 text-zinc-700 border-zinc-200",
};

export function ProductCard({
  product,
  onQuickView,
}: {
  product: ProductCardData;
  onQuickView?: (product: ProductCardData) => void;
}) {
  const { addToCart, toggleWishlist, wishlistIds } = useStore();
  const [adding, setAdding] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);
  const effectivePrice = product.promoPrice ?? product.sellingPrice;
  const inStock = product.availableStock > 0;
  const imgUrl = product.images[0]?.url || "/samples/iphone-15-pro.svg";

  return (
    <article className="group flex flex-col rounded-2xl border border-zinc-200/90 bg-white overflow-hidden transition-all duration-200 hover:border-zinc-300 hover:shadow-md">
      {/* Image stage */}
      <div className="relative aspect-[4/3] bg-zinc-50 overflow-hidden">
        <Link href={`/product/${product.slug}`} prefetch={true} className="block h-full w-full">
          <img
            src={imgUrl}
            alt={product.title}
            loading="lazy"
            className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Top badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              CONDITION_STYLES[product.conditionGrade] ??
              "bg-zinc-100 text-zinc-800 border-zinc-200"
            }`}
          >
            {product.conditionGrade}
          </span>
          {product.discountPercent > 0 && (
            <span className="inline-flex items-center rounded-full bg-zinc-950 px-2 py-0.5 text-[11px] font-semibold text-white">
              {product.discountPercent}% OFF
            </span>
          )}
        </div>

        {/* Wishlist & Quick View */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            className={`flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-xs transition-colors ${
              isWishlisted
                ? "border-rose-200 text-rose-600"
                : "border-zinc-200 text-zinc-500 hover:text-zinc-950"
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? "fill-rose-600" : ""}`} />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label="Quick view"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white/95 text-zinc-500 shadow-xs hover:text-zinc-950 transition-colors"
            >
              <Eye className="h-4 w-4" />
            </button>
          )}
        </div>

        {product.isSampleData && (
          <span className="absolute bottom-2.5 left-3 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-medium text-zinc-500 border border-zinc-200">
            Sample Listing
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4 min-w-0">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <span className="truncate">{product.brand.name}</span>
          {product.isVerified && (
            <span className="inline-flex items-center gap-1 text-emerald-700 normal-case tracking-normal font-medium shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              QC Verified
            </span>
          )}
        </div>

        <Link
          href={`/product/${product.slug}`}
          prefetch={true}
          className="mt-1 text-sm sm:text-base font-bold text-zinc-950 hover:text-emerald-700 transition-colors line-clamp-1"
        >
          {product.title}
        </Link>

        <p className="mt-0.5 text-xs text-zinc-500 line-clamp-1">
          {product.ram} • {product.storage} • {product.color}
        </p>

        {/* Health & Warranty */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] text-zinc-600">
          {product.batteryHealth && (
            <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-medium">
              <BatteryCharging className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              {product.batteryHealth}% Battery
            </span>
          )}
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium">
            {product.warrantyMonths}M Warranty
          </span>
        </div>

        {/* Price + Action */}
        <div className="mt-auto pt-4 flex items-end justify-between gap-2 border-t border-zinc-100 mt-4">
          <div className="min-w-0">
            <div className="text-base sm:text-lg font-extrabold text-zinc-950 tabular-nums leading-none">
              {formatINR(effectivePrice)}
            </div>
            {product.mrp && product.mrp > effectivePrice && (
              <div className="mt-1 text-xs text-zinc-400 line-through tabular-nums">
                {formatINR(product.mrp)}
              </div>
            )}
          </div>

          {inStock ? (
            <button
              type="button"
              disabled={adding}
              onClick={async () => {
                setAdding(true);
                try {
                  await addToCart(product.id, 1);
                } finally {
                  setAdding(false);
                }
              }}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShoppingBag className="h-3.5 w-3.5" />
              )}
              <span>{adding ? "Adding..." : "Add"}</span>
            </button>
          ) : (
            <span className="rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-500">
              Sold Out
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
