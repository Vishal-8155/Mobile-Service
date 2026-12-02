"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, ShieldCheck, BatteryCharging, ShoppingBag, ArrowRight, Loader2 } from "lucide-react";
import { ProductCardData } from "./ProductCard";
import { formatINR } from "@/lib/format";
import { useStore } from "./StoreProvider";

export function QuickViewModal({
  product,
  onClose,
}: {
  product: ProductCardData | null;
  onClose: () => void;
}) {
  const { addToCart } = useStore();
  const [adding, setAdding] = useState(false);
  if (!product) return null;

  const effectivePrice = product.promoPrice ?? product.sellingPrice;
  const imgUrl = product.images[0]?.url || "/samples/iphone-15-pro.svg";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.title}`}
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-10 rounded-full bg-white/90 border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-zinc-50 p-6 flex items-center justify-center">
          <img
            src={imgUrl}
            alt={product.title}
            className="max-h-72 w-auto object-contain"
          />
        </div>

        <div className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              <span>{product.brand.name}</span>
              <span>•</span>
              <span>{product.conditionGrade}</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-zinc-950">{product.title}</h2>
            <p className="mt-1 text-sm text-zinc-500">
              {product.ram} RAM • {product.storage} • {product.color}
            </p>

            <div className="mt-4 flex items-baseline gap-2.5">
              <span className="text-2xl font-extrabold text-zinc-950 tabular-nums">
                {formatINR(effectivePrice)}
              </span>
              {product.mrp && product.mrp > effectivePrice && (
                <span className="text-sm text-zinc-400 line-through tabular-nums">
                  {formatINR(product.mrp)}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="text-xs font-bold text-emerald-700">
                  Save {product.discountPercent}%
                </span>
              )}
            </div>

            <div className="mt-4 space-y-2 text-xs text-zinc-600 border-t border-zinc-100 pt-4">
              {product.batteryHealth && (
                <div className="flex items-center gap-2">
                  <BatteryCharging className="h-4 w-4 text-emerald-600" />
                  <span>Battery Health: <strong>{product.batteryHealth}%</strong></span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span><strong>{product.warrantyMonths} Months</strong> Hardware Warranty &amp; 7-Day Returns</span>
              </div>
              <p className="text-zinc-500 pt-1">
                {product.availableStock > 0
                  ? `${product.availableStock} verified unit(s) ready to ship`
                  : "Currently out of stock"}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {product.availableStock > 0 && (
              <button
                type="button"
                disabled={adding}
                onClick={async () => {
                  setAdding(true);
                  try {
                    const ok = await addToCart(product.id, 1);
                    if (ok) onClose();
                  } finally {
                    setAdding(false);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {adding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingBag className="h-4 w-4" />
                )}
                <span>{adding ? "Adding..." : "Add to Cart"}</span>
              </button>
            )}
            <Link
              href={`/product/${product.slug}`}
              onClick={onClose}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors"
            >
              <span>View Full Inspection Report</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
