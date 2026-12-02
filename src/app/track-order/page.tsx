"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Package, CheckCircle2, Truck, Search } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { formatDateTimeIN, formatINR } from "@/lib/format";

const ORDER_MILESTONES = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "QUALITY_CHECK",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  shippingName: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  createdAt: string;
  statusHistory: Array<{ status: string; note: string; timestamp: string }>;
  items: Array<{
    id: string;
    productTitle: string;
    specsSummary: string | null;
    unitPrice: number;
    quantity: number;
  }>;
  delivery: {
    status: string;
    courierName: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    estimatedDate: string | null;
  } | null;
}

function TrackOrderInner() {
  const sp = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(sp.get("orderNumber") ?? "");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const performLookup = async (ordNo: string, ph: string) => {
    if (!ordNo.trim()) return;
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ orderNumber: ordNo.trim() });
      if (ph.trim()) qs.set("phone", ph.trim());
      const res = await fetch(`/api/orders/track?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.error || "Unable to find order");
      } else {
        setOrder(data.order);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = sp.get("orderNumber");
    if (initial) {
      const t = setTimeout(() => {
        void performLookup(initial, "");
      }, 0);
      return () => clearTimeout(t);
    }
  }, [sp]);

  const currentIdx = order ? ORDER_MILESTONES.indexOf(order.status) : -1;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-950 text-white mb-4">
          <Package className="h-6 w-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">Track Your Order</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Enter your order number and checkout mobile number for live status updates
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(orderNumber, phone);
        }}
        className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="Order Number (e.g. VC-2612-4821)"
          className="flex-1 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-mono uppercase"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit Mobile (if guest)"
          className="sm:w-52 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-600"
        >
          <Search className="h-4 w-4" />
          <span>{loading ? "Checking..." : "Track"}</span>
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-8 space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <div className="text-xs text-zinc-500">Order Number</div>
                <div className="text-lg font-extrabold font-mono text-zinc-950">
                  {order.orderNumber}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                  {order.status.replaceAll("_", " ")}
                </span>
                <div className="text-xs text-zinc-500 mt-1">
                  Total: {formatINR(order.totalAmount)} ({order.paymentMethod})
                </div>
              </div>
            </div>

            {/* Milestone Progress */}
            {currentIdx >= 0 && (
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ORDER_MILESTONES.map((step, idx) => {
                  const done = idx <= currentIdx;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl border p-3 text-xs ${
                        done
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                          : "border-zinc-200 bg-zinc-50 text-zinc-400"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            done ? "text-emerald-600" : "text-zinc-300"
                          }`}
                        />
                        <span>{step.replaceAll("_", " ")}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {order.delivery && (
              <div className="mt-6 rounded-xl bg-zinc-50 border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5">
                  <Truck className="h-4 w-4 text-emerald-700" />
                  <div>
                    <div className="font-bold text-zinc-900">
                      Courier: {order.delivery.courierName || "VeriCell Express"}
                    </div>
                    <div className="text-zinc-500">
                      AWB / Tracking: {order.delivery.trackingNumber || "Assigning soon"}
                    </div>
                  </div>
                </div>
                <div className="text-zinc-600">
                  Destination: {order.shippingCity}, {order.shippingState} – {order.shippingPincode}
                </div>
              </div>
            )}
          </div>

          {/* Timeline & Items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-bold text-zinc-950 mb-4">Status Timeline</h2>
              <div className="space-y-4">
                {(order.statusHistory ?? []).map((ev, i) => (
                  <div key={i} className="border-l-2 border-emerald-600 pl-3.5">
                    <div className="text-xs font-bold text-zinc-950">
                      {ev.status.replaceAll("_", " ")}
                    </div>
                    <div className="text-xs text-zinc-600">{ev.note}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {formatDateTimeIN(ev.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-bold text-zinc-950 mb-4">Items in Order</h2>
              <div className="space-y-3">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm border-b border-zinc-100 pb-2.5">
                    <div>
                      <div className="font-semibold text-zinc-950">{item.productTitle}</div>
                      <div className="text-xs text-zinc-500">{item.specsSummary}</div>
                    </div>
                    <div className="font-bold tabular-nums">{formatINR(item.unitPrice)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center text-sm text-zinc-500">Loading tracker...</div>}>
          <TrackOrderInner />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
