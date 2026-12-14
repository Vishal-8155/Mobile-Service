"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, KeyRound, RotateCcw } from "lucide-react";
import { CameraSelfieCapture } from "@/frontend/components/admin/CameraSelfieCapture";

export function DeliveryReturnPickupForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [conditionPhotoUrl, setConditionPhotoUrl] = useState("");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!conditionPhotoUrl) {
      setError("Please capture a live camera photo of the mobile condition first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/return-pickup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp, conditionPhotoUrl }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to verify return pickup");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while verifying return pickup");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-4"
    >
      <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
        <RotateCcw className="h-4 w-4 text-amber-700" />
        Return Pickup — Live Condition Photo &amp; OTP Verification
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
          <Camera className="h-3.5 w-3.5 text-emerald-600" />
          1. Capture Live Mobile Condition Photo *
        </p>
        <p className="text-[11px] text-zinc-500">
          Take a live camera photo of the returned mobile before entering the buyer&apos;s Return OTP.
        </p>
        <CameraSelfieCapture
          value={conditionPhotoUrl}
          onChange={setConditionPhotoUrl}
          title="Live Mobile Condition Photo"
          subtitle="Capture live camera photo of the returned mobile condition"
          facingMode="environment"
          scope="evidence"
        />
      </div>

      <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
          <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
          2. Enter Buyer&apos;s 6-Digit Return Pickup OTP *
        </label>
        <input
          type="text"
          inputMode="numeric"
          required
          maxLength={6}
          pattern="\d{6}"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
          placeholder="6-digit OTP from buyer"
          className="input font-mono text-lg tracking-[0.3em]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting || !conditionPhotoUrl || otp.length !== 6}
        className="w-full rounded-xl bg-amber-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
      >
        {submitting ? "Verifying Return Pickup..." : "Confirm Return Pickup"}
      </button>
    </form>
  );
}
