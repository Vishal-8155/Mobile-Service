"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ShoppingBag, Loader2 } from "lucide-react";
import {
  calculateOrderFees,
  DELIVERY_FEE,
  PLATFORM_FEE,
  formatINR,
} from "@/backend/lib/format";

export function BuyButton({
  productId,
  productPrice,
  defaultPhone,
  hasPortalPin = false,
}: {
  productId: string;
  productPrice: number;
  defaultPhone?: string | null;
  hasPortalPin?: boolean;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone || "");
  const [notes, setNotes] = useState("");
  const [portalPin, setPortalPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const fees = calculateOrderFees(productPrice);
  const buyerTotal = fees.buyerTotal;

  async function handleOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          productId,
          phone: phone.trim() || undefined,
          notes: notes.trim() || undefined,
          ...(hasPortalPin ? { portalPin: portalPin.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          idempotencyKeyRef.current = null;
        }
        setError(json.error || "Could not place order");
        return;
      }
      idempotencyKeyRef.current = null;
      router.push(`/orders/${json.order.id}`);
      router.refresh();
    } catch {
      setError("Network error while placing order");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleOrder}
      className="space-y-4 rounded-2xl border border-[#d2e4d9] bg-[#f2f8f4] p-3 sm:p-5 [&_.input]:text-base [&_label]:mb-2 [&_label]:text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          Cash on Delivery (COD)
        </span>
        <span className="text-xs text-zinc-500">OTP verified handover</span>
      </div>

      <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 text-sm">
        {fees.offerActive && (
          <div className="mb-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
            Monthly Offer Active: 50% OFF Fees + {formatINR(fees.promoDiscount)} OFF Mobile
          </div>
        )}
        <div className="flex justify-between text-zinc-600">
          <span>Mobile Price</span>
          <span className="tabular-nums font-medium text-zinc-900">
            {formatINR(productPrice)}
          </span>
        </div>
        {fees.promoDiscount > 0 && (
          <div className="flex justify-between font-medium text-emerald-700">
            <span>Monthly Sale Discount</span>
            <span className="tabular-nums">-{formatINR(fees.promoDiscount)}</span>
          </div>
        )}
        <div className="flex justify-between text-zinc-600">
          <span>
            + Delivery Fee{" "}
            {fees.offerActive && (
              <span className="text-[10px] font-semibold text-rose-600">
                (50% OFF, was {formatINR(DELIVERY_FEE)})
              </span>
            )}
          </span>
          <span className="tabular-nums font-medium text-zinc-900">
            +{formatINR(fees.deliveryFee)}
          </span>
        </div>
        <div className="flex justify-between text-zinc-600">
          <span>
            + Platform Fee{" "}
            {fees.offerActive && (
              <span className="text-[10px] font-semibold text-rose-600">
                (50% OFF, was {formatINR(PLATFORM_FEE)})
              </span>
            )}
          </span>
          <span className="tabular-nums font-medium text-zinc-900">
            +{formatINR(fees.platformFee)}
          </span>
        </div>
        <div className="flex justify-between flex-wrap gap-2 border-t border-zinc-200 pt-3 font-bold text-zinc-900">
          <span>Total Payable (COD)</span>
          <span className="tabular-nums text-emerald-700">
            {formatINR(buyerTotal)}
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="order-contact" className="mb-1 block text-xs font-medium text-zinc-700">
          Contact Phone (optional)
        </label>
        <input
          id="order-contact"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile number"
          className="input"
        />
      </div>

      <div>
        <label htmlFor="order-notes" className="mb-1 block text-xs font-medium text-zinc-700">
          Delivery Notes (optional)
        </label>
        <textarea
          id="order-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Preferred delivery window or instructions..."
          className="input"
        />
      </div>

      {hasPortalPin && (
        <div>
          <label htmlFor="order-pin" className="mb-1 block text-xs font-medium text-zinc-700">
            Portal PIN *
          </label>
          <input
            id="order-pin"
            type="password"
            inputMode="numeric"
            required
            maxLength={6}
            value={portalPin}
            onChange={(e) => setPortalPin(e.target.value.replace(/\D/g, ""))}
            placeholder="Enter your Portal PIN"
            className="input font-mono"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#076349] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShoppingBag className="h-4 w-4" />
        )}
        {loading
          ? "Placing COD Order..."
          : `Place COD Order (${formatINR(buyerTotal)})`}
      </button>
    </form>
  );
}
