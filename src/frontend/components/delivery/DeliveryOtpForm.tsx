"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { compressImageFile } from "@/frontend/lib/image-compress";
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
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState("");
  const [lockChecklist, setLockChecklist] = useState({
    lockFree: false,
    powersOn: false,
    conditionMatches: false,
    imeiMatches: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isPickup = step === "PICKUP";
  const allChecksPassed =
    lockChecklist.lockFree &&
    lockChecklist.powersOn &&
    lockChecklist.conditionMatches &&
    lockChecklist.imeiMatches;
  const canSubmit =
    !loading &&
    !uploadingPhoto &&
    otp.length === 6 &&
    (!isPickup || (allChecksPassed && Boolean(pickupPhotoUrl)));

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const file = await compressImageFile(rawFile);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Pickup photo upload failed");
      }
      setPickupPhotoUrl(json.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pickup photo upload failed");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPickup && !allChecksPassed) {
      setError("Complete all 4 device-lock & condition checks first.");
      return;
    }
    if (isPickup && !pickupPhotoUrl) {
      setError("Upload a live pickup evidence photo first.");
      return;
    }
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPickup
            ? { step, otp, pickupPhotoUrl, lockChecklist }
            : { step, otp }
        ),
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

      {isPickup && (
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
            4-Point Pickup Inspection
          </p>
          <div className="space-y-2 text-xs text-zinc-700">
            {(
              [
                ["lockFree", "iCloud / Google FRP / MDM / EMI lock is OFF"],
                ["powersOn", "Device powers on and charges normally"],
                ["conditionMatches", "Screen & body match the listing condition"],
                ["imeiMatches", "IMEI (*#06#) matches listing last 4 digits"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={lockChecklist[key]}
                  onChange={(e) =>
                    setLockChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-zinc-300 text-zinc-900"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="border-t border-zinc-100 pt-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100">
                <Camera className="h-3.5 w-3.5" />
                {uploadingPhoto
                  ? "Uploading..."
                  : pickupPhotoUrl
                    ? "Retake Pickup Photo"
                    : "Take Pickup Photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  disabled={uploadingPhoto}
                  className="hidden"
                />
              </label>
              {pickupPhotoUrl && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Photo attached
                </span>
              )}
            </div>
          </div>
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
          disabled={!canSubmit}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {step === "PICKUP" ? "Verify Pickup" : "Complete Handover"}
        </button>
      </div>
    </form>
  );
}
