"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import { compressImageFile } from "@/frontend/lib/image-compress";

export function BuyerOrderCancelAndReturn({
  orderId,
  status,
  hasPickupVerified,
  isBuyer,
  isAdmin,
  canReturnWithin7Days,
  returnStatus,
  returnReason,
  returnNotes,
  returnPhotoUrl,
  returnPickupOtp,
  returnConditionPhotoUrl,
}: {
  orderId: string;
  status: string;
  hasPickupVerified: boolean;
  isBuyer: boolean;
  isAdmin: boolean;
  canReturnWithin7Days: boolean;
  returnStatus: string;
  returnReason?: string | null;
  returnNotes?: string | null;
  returnPhotoUrl?: string | null;
  returnPickupOtp?: string | null;
  returnConditionPhotoUrl?: string | null;
}) {
  const router = useRouter();
  const canCancel =
    (isBuyer || isAdmin) &&
    !hasPickupVerified &&
    (status === "RECEIVED" ||
      status === "PICKUP_ASSIGNED" ||
      status === "PICKUP_VERIFICATION_PENDING");

  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [showReturnForm, setShowReturnForm] = useState(false);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancelOrder() {
    setError(null);
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not cancel order");
        return;
      }
      setShowCancelBox(false);
      router.refresh();
    } catch {
      setError("Network error while cancelling order");
    } finally {
      setCancelling(false);
    }
  }

  async function handleReturnPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      const fd = new FormData();
      fd.append("file", compressed);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to upload photo");
        return;
      }
      setPhotoUrl(json.url);
    } catch {
      setError("Photo upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmitReturn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmittingReturn(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason,
          notes: notes.trim() || undefined,
          photoUrl: photoUrl || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit return request");
        return;
      }
      setShowReturnForm(false);
      router.refresh();
    } catch {
      setError("Network error while submitting return request");
    } finally {
      setSubmittingReturn(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Pre-Pickup Cancel Order */}
      {canCancel && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div className="text-xs">
                <p className="font-semibold text-rose-950">Need to cancel this order?</p>
                <p className="text-rose-800">
                  You can cancel anytime before the delivery partner picks up the mobile from the seller.
                </p>
              </div>
            </div>
            {!showCancelBox && (
              <button
                type="button"
                onClick={() => setShowCancelBox(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Order
              </button>
            )}
          </div>

          {showCancelBox && (
            <div className="mt-3 space-y-2.5 border-t border-rose-200 pt-3">
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancellation (optional)"
                className="input"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancelOrder}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancel Order"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelBox(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Keep Order
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7-Day Checking Warranty Return Order (Buyer only, after delivery) */}
      {isBuyer && status === "COMPLETED" && returnStatus === "NONE" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-semibold text-zinc-900">
                  7 Days Checking Warranty
                </p>
                <p className="text-zinc-600">
                  {canReturnWithin7Days
                    ? "Found a hardware, display, or network problem? Request a return within 7 days of delivery."
                    : "The 7-day checking warranty window for this order has ended."}
                </p>
              </div>
            </div>
            {canReturnWithin7Days && !showReturnForm && (
              <button
                type="button"
                onClick={() => setShowReturnForm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Return Order
              </button>
            )}
          </div>

          {showReturnForm && (
            <form
              onSubmit={handleSubmitReturn}
              className="mt-4 space-y-3 border-t border-zinc-100 pt-4"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Why are you returning this mobile? *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe the issue found during checking (e.g. mic not working, display touch issue, battery drain)..."
                  className="input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Additional Notes (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any preferred pickup time or extra details"
                  className="input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Upload Issue Photo (optional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Uploading..." : photoUrl ? "Change Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploading}
                      onChange={handleReturnPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt="Return evidence"
                      className="h-12 w-12 rounded-lg border border-zinc-200 object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submittingReturn || uploading}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                >
                  {submittingReturn ? "Submitting..." : "Submit Return Request"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReturnForm(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Return Status Display */}
      {returnStatus !== "NONE" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-amber-950">
              7-Day Return Status: {returnStatus.replace(/_/g, " ")}
            </p>
          </div>
          {returnReason && (
            <p className="text-amber-900">
              <span className="font-semibold">Reason:</span> {returnReason}
            </p>
          )}
          {returnNotes && (
            <p className="text-amber-800">
              <span className="font-semibold">Notes:</span> {returnNotes}
            </p>
          )}
          {returnPhotoUrl && (
            <div>
              <p className="mb-1 font-semibold text-amber-900">Buyer Uploaded Photo:</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={returnPhotoUrl}
                alt="Buyer return photo"
                className="h-20 w-20 rounded-xl border border-amber-200 object-cover"
              />
            </div>
          )}
          {isBuyer && returnPickupOtp && returnStatus === "PICKUP_ASSIGNED" && (
            <div className="mt-2 rounded-xl border border-emerald-300 bg-white p-3.5">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                <KeyRound className="h-4 w-4 text-emerald-700" />
                Return Pickup OTP
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-600">
                Share this OTP with the delivery partner after they capture the mobile condition photo.
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-[0.35em] text-zinc-900">
                {returnPickupOtp}
              </p>
            </div>
          )}
          {returnConditionPhotoUrl && (
            <div>
              <p className="mb-1 font-semibold text-emerald-900">
                Delivery Partner Live Condition Photo:
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={returnConditionPhotoUrl}
                alt="Return pickup condition"
                className="h-24 w-24 rounded-xl border border-emerald-200 object-cover"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
