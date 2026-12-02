"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, Tag } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/format";

export default function CartPage() {
  const { cartItems, cartSummary, updateCartQty, removeFromCart, showToast } = useStore();
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description: string | null;
  } | null>(null);
  const [applying, setApplying] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setApplying(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode.trim(),
          subtotal: cartSummary.subtotal,
          productIds: cartItems.map((i) => i.productId),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Invalid coupon", "error");
        setAppliedCoupon(null);
        return;
      }
      setAppliedCoupon(data.coupon);
      showToast(`Coupon ${data.coupon.code} applied!`);
    } finally {
      setApplying(false);
    }
  };

  const finalTotal = Math.max(
    0,
    cartSummary.subtotal - (appliedCoupon?.discountAmount ?? 0) + cartSummary.shippingFee
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 mb-8">
          Shopping Cart
        </h1>

        {cartItems.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-zinc-300" />
            <h2 className="mt-4 text-lg font-bold text-zinc-950">Your cart is empty</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Explore our lab-verified pre-owned smartphones to find your next upgrade.
            </p>
            <Link
              href="/mobiles"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              <span>Browse Smartphones</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              {cartItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4"
                >
                  <Link href={`/product/${item.product.slug}`} className="shrink-0">
                    <img
                      src={item.product.images[0]?.url || "/samples/iphone-15-pro.svg"}
                      alt={item.product.title}
                      className="h-24 w-24 rounded-xl bg-zinc-50 object-contain p-2 border border-zinc-100"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-emerald-700 uppercase">
                      {item.product.brand.name} • {item.product.conditionGrade}
                    </div>
                    <Link
                      href={`/product/${item.product.slug}`}
                      className="text-base font-bold text-zinc-950 hover:underline block truncate"
                    >
                      {item.product.title}
                    </Link>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {item.product.ram} • {item.product.storage} • {item.product.color} •{" "}
                      {item.product.warrantyMonths}M Warranty
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      {item.availableStock} unit(s) in stock
                    </p>
                  </div>

                  <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="inline-flex items-center rounded-xl border border-zinc-200">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="p-2 text-zinc-600 hover:text-zinc-950"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-sm font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.availableStock}
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        className="p-2 text-zinc-600 hover:text-zinc-950 disabled:opacity-30"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[90px]">
                      <div className="text-base font-extrabold text-zinc-950 tabular-nums">
                        {formatINR(item.lineTotal)}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="mt-1 inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <Link
                href="/mobiles"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-zinc-950"
              >
                ← Continue Shopping
              </Link>
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-5">
                <h2 className="text-lg font-bold text-zinc-950">Order Summary</h2>

                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Coupon code (e.g. WELCOME500)"
                      className="w-full rounded-xl border border-zinc-200 pl-8 pr-3 py-2 text-xs font-mono uppercase focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={applying}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-800 hover:bg-zinc-100"
                  >
                    {applying ? "..." : "Apply"}
                  </button>
                </form>

                {appliedCoupon && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between">
                    <span>
                      <strong>{appliedCoupon.code}</strong> applied (-
                      {formatINR(appliedCoupon.discountAmount)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponCode("");
                      }}
                      className="underline font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="space-y-2.5 text-sm border-t border-zinc-100 pt-4">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal ({cartSummary.itemCount} items)</span>
                    <span className="font-semibold text-zinc-950 tabular-nums">
                      {formatINR(cartSummary.subtotal)}
                    </span>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon Discount</span>
                      <span className="font-semibold tabular-nums">
                        -{formatINR(appliedCoupon.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <span>Insured Delivery</span>
                    <span className="font-semibold text-zinc-950 tabular-nums">
                      {cartSummary.shippingFee === 0
                        ? "FREE"
                        : formatINR(cartSummary.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-zinc-950 border-t border-zinc-100 pt-3">
                    <span>Total Payable</span>
                    <span className="tabular-nums">{formatINR(finalTotal)}</span>
                  </div>
                </div>

                <Link
                  href={
                    appliedCoupon
                      ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                      : "/checkout"
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-600 transition-colors"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
