"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Package, ShieldCheck, XCircle, RotateCcw } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { formatDateIN, formatINR } from "@/lib/format";

interface OrderItemRow {
  id: string;
  productTitle: string;
  productSlug: string;
  specsSummary: string | null;
  unitPrice: number;
  warrantyMonths: number;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  items: OrderItemRow[];
}

export default function AccountOrdersPage() {
  const { showToast } = useStore();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account/orders");
      if (res.ok) {
        const d = await res.json();
        setOrders(d.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const handleCancel = async (orderId: string) => {
    const res = await fetch(`/api/account/orders/${orderId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Cancelled by customer from account" }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Unable to cancel order", "error");
      return;
    }
    showToast("Order cancelled");
    loadOrders();
  };

  const handleReturn = async (orderId: string) => {
    const reason = window.prompt("Please enter the reason for your return request:");
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch(`/api/account/orders/${orderId}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason.trim() }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Unable to request return", "error");
      return;
    }
    showToast("Return request submitted");
    loadOrders();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-zinc-950">My Orders &amp; Warranties</h1>
            <Link href="/account" className="text-xs font-semibold text-emerald-700 hover:underline">
              ← Back to Account
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-36 rounded-2xl bg-white border border-zinc-200 animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-zinc-300" />
            <p className="mt-3 text-sm text-zinc-600">You have not placed any orders yet.</p>
            <Link
              href="/mobiles"
              className="mt-4 inline-block rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white"
            >
              Browse Phones
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const canCancel = ["ORDER_PLACED", "PAYMENT_CONFIRMED", "PROCESSING"].includes(
                order.status
              );
              const canReturn = order.status === "DELIVERED";
              return (
                <div key={order.id} className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                    <div>
                      <span className="font-mono text-sm font-extrabold text-zinc-950">
                        {order.orderNumber}
                      </span>
                      <span className="ml-3 text-xs text-zinc-500">
                        Placed {formatDateIN(order.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        {order.status.replaceAll("_", " ")}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div>
                          <Link
                            href={`/product/${item.productSlug}`}
                            className="font-bold text-zinc-950 hover:underline"
                          >
                            {item.productTitle}
                          </Link>
                          <div className="text-xs text-zinc-500">{item.specsSummary}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                            {item.warrantyMonths}M Warranty
                          </span>
                          <span className="font-bold tabular-nums">{formatINR(item.unitPrice)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100">
                    <Link
                      href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                      className="rounded-xl border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                    >
                      Track Delivery
                    </Link>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel Order
                      </button>
                    )}
                    {canReturn && (
                      <button
                        type="button"
                        onClick={() => handleReturn(order.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Request Return
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
