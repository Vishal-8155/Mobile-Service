"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { playDeliveredSound, playPickupConfirmSound } from "@/frontend/lib/sound";

export function DeliveryOtpForm({
  orderId,
  step,
}: {
  orderId: string;
  step: "PICKUP" | "HANDOVER";
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, otp }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "OTP verification failed");
        return;
      }
      setOtp("");
      if (step === "PICKUP") {
        playPickupConfirmSound();
        setSuccess("Pickup OTP verified! Mobile collected and marked Out for Delivery.");
      } else {
        playDeliveredSound();
        setSuccess("Handover OTP verified! Delivery completed.");
      }
      router.refresh();
    } catch {
      setError("Network error while verifying OTP");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5"
    >
      <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
        <KeyRound className="h-4 w-4 text-emerald-700" />
        {step === "PICKUP"
          ? "Step 1: Verify Seller Pickup OTP"
          : "Step 2: Verify Buyer Handover OTP"}
      </div>
      <p className="text-xs text-emerald-800">
        {step === "PICKUP"
          ? "Ask the original seller shop for their 6-digit Pickup OTP to confirm mobile collection."
          : "Ask the destination buyer shop for their 6-digit Handover OTP after collecting COD payment."}
      </p>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-700">
          {success}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          required
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
          placeholder="Enter 6-digit OTP"
          className="input !w-48 text-center font-mono text-base tracking-[0.25em]"
        />
        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {step === "PICKUP" ? "Verify Pickup" : "Complete Handover"}
        </button>
      </div>
    </form>
  );
}
