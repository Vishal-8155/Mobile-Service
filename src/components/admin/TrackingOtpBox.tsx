"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

export function TrackingOtpBox({
  orderId,
  mode,
}: {
  orderId: string;
  mode: "PICKUP" | "HANDOVER";
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const action = mode === "PICKUP" ? "verify_pickup" : "verify_handover";
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, otp: otp.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid OTP");
        return;
      }
      setOtp("");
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
      className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3"
    >
      <span className="text-xs font-medium text-zinc-700">
        {mode === "PICKUP"
          ? "Pickup Person Verification:"
          : "Delivery Person Verification:"}
      </span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        required
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder={
          mode === "PICKUP" ? "Enter 6-digit Pickup OTP" : "Enter 6-digit Delivery OTP"
        }
        className="input w-48 font-mono text-xs tracking-widest"
      />
      <button
        type="submit"
        disabled={loading || otp.length !== 6}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {loading
          ? "Verifying..."
          : mode === "PICKUP"
            ? "Mark Collected"
            : "Mark Delivered"}
      </button>
      {error && <span className="text-xs font-medium text-rose-600">{error}</span>}
    </form>
  );
}
