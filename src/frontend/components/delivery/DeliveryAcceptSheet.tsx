"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, MapPin, Truck, X } from "lucide-react";
import { SlideToConfirm } from "@/frontend/components/delivery/SlideToConfirm";
import { playPickupConfirmSound } from "@/frontend/lib/sound";

export function DeliveryAcceptSheet({
  orderId,
  orderNumber,
  sellerShop,
  sellerAddress,
}: {
  orderId: string;
  orderNumber: string;
  sellerShop: string;
  sellerAddress: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirmPickup() {
    setError(null);
    const res = await fetch(`/api/delivery/orders/${orderId}/accept`, {
      method: "POST",
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to confirm pickup");
      throw new Error(json.error || "Failed to confirm pickup");
    }
    playPickupConfirmSound();
    setTimeout(() => {
      setOpen(false);
      router.refresh();
    }, 550);
  }

  return (
    <>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
          <Truck className="h-4 w-4 text-emerald-700" />
          New Pickup Assigned ({orderNumber})
        </div>
        <p className="text-xs text-emerald-800">
          Accept this order and slide to confirm pickup before heading to{" "}
          <span className="font-semibold">{sellerShop}</span> to collect the mobile and verify Seller Pickup OTP.
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          Accept Order
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border-t border-zinc-200 bg-white p-6 shadow-2xl space-y-4 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1.5 w-12 rounded-full bg-zinc-200" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Confirm Pickup
                </p>
                <h3 className="text-lg font-bold text-zinc-900">{sellerShop}</h3>
                {sellerAddress && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {sellerAddress}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close confirm pickup sheet"
                className="rounded-full bg-zinc-100 p-1.5 text-zinc-500 hover:bg-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <SlideToConfirm
              onConfirm={handleConfirmPickup}
              label="Slide To Confirm"
              confirmedLabel="Confirmed!"
            />

            <p className="text-center text-[11px] text-zinc-400">
              After confirming, go to the seller shop and enter their 6-digit Pickup OTP.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
