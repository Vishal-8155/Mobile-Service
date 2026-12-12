"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrderStatus } from "@prisma/client";

export function AdminOrderActions({
  orderId,
  status,
  pickupPersonName,
  deliveryPartners = [],
  currentPartnerId = null,
}: {
  orderId: string;
  status: OrderStatus;
  pickupPersonName: string | null;
  deliveryPartners?: { id: string; name: string; phone: string | null; isOnline?: boolean }[];
  currentPartnerId?: string | null;
}) {
  const router = useRouter();
  const [agentName, setAgentName] = useState(pickupPersonName || "");
  const [partnerId, setPartnerId] = useState(currentPartnerId || "");
  const [otp, setOtp] = useState("");
  const [verifierName, setVerifierName] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function postAction(payload: Record<string, unknown>, okMessage: string) {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Action failed");
        return;
      }
      setSuccess(okMessage);
      setOtp("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  if (status === "COMPLETED" || status === "CANCELLED") {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
        This order is <span className="font-semibold">{status}</span>. No further actions are available.
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
      <h3 className="text-sm font-semibold text-zinc-900">Order Workflow Actions</h3>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          {success}
        </div>
      )}

      {status === "RECEIVED" && (
        <div className="space-y-3 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
          <label className="block text-xs font-medium text-zinc-700">
            Assign Delivery Partner / Pickup Person
          </label>
          {deliveryPartners.length > 0 && (
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="input"
            >
              <option value="">-- Select Delivery Partner --</option>
              {deliveryPartners.map((dp) => (
                <option key={dp.id} value={dp.id}>
                  {dp.name} {dp.phone ? `(${dp.phone})` : ""} —{" "}
                  {dp.isOnline === false ? "Offline" : "Online"}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="Or enter runner name manually"
              className="input"
            />
            <button
              type="button"
              disabled={loading || (!partnerId && agentName.trim().length < 2)}
              onClick={() =>
                postAction(
                  {
                    action: "assign_pickup",
                    ...(partnerId
                      ? { deliveryPartnerId: partnerId }
                      : { pickupPersonName: agentName.trim() }),
                  },
                  "Delivery partner assigned."
                )
              }
              className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Assign Pickup
            </button>
          </div>
        </div>
      )}

      {status === "FAILED" && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
          This delivery was marked FAILED. Reassign an active rider below to
          resume pickup/handover, or cancel the order if uncollected.
        </div>
      )}

      {status !== "RECEIVED" && deliveryPartners.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-100 bg-zinc-50 p-3">
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="input !w-72"
            >
              <option value="">
                {status === "FAILED"
                  ? "-- Reassign Rider & Resume --"
                  : "-- Reassign Delivery Partner --"}
              </option>
              {deliveryPartners.map((dp) => (
                <option key={dp.id} value={dp.id}>
                  {dp.name} {dp.phone ? `(${dp.phone})` : ""} —{" "}
                  {dp.isOnline === false ? "Offline" : "Online"}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loading || !partnerId}
              onClick={() =>
                postAction(
                  { action: "reassign_delivery", deliveryPartnerId: partnerId },
                  status === "FAILED"
                    ? "Failed delivery recovered and reassigned to rider."
                    : "Delivery partner reassigned."
                )
              }
              className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
            >
              {status === "FAILED" ? "Reassign & Resume" : "Reassign Partner"}
            </button>
          </div>
        )}

      {status === "PICKUP_ASSIGNED" && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              postAction(
                { action: "begin_pickup_verification" },
                "Pickup verification marked pending."
              )
            }
            className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            Begin Pickup Verification
          </button>
        </div>
      )}

      {(status === "PICKUP_ASSIGNED" || status === "PICKUP_VERIFICATION_PENDING") && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-semibold text-emerald-900">
            Verify Seller Pickup OTP
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="6-digit Pickup OTP"
              className="input font-mono"
            />
            <input
              type="text"
              value={verifierName}
              onChange={(e) => setVerifierName(e.target.value)}
              placeholder="Verifier name (optional)"
              className="input"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading || otp.length !== 6}
              onClick={() =>
                postAction(
                  {
                    action: "verify_pickup",
                    otp,
                    verifierName: verifierName.trim() || undefined,
                  },
                  "Pickup verified! Device collected and handover OTP generated."
                )
              }
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Verify Pickup OTP
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                postAction(
                  { action: "regenerate_otp", type: "PICKUP" },
                  "Pickup OTP regenerated."
                )
              }
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Regenerate Pickup OTP
            </button>
          </div>
        </div>
      )}

      {status === "COLLECTED" && (
        <div>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              postAction(
                { action: "begin_handover" },
                "Order moved to Handover Pending."
              )
            }
            className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            Begin Handover
          </button>
        </div>
      )}

      {(status === "COLLECTED" || status === "HANDOVER_PENDING") && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-semibold text-emerald-900">
            Verify Buyer Handover OTP (Completes COD Order)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="6-digit Handover OTP"
              className="input font-mono"
            />
            <input
              type="text"
              value={verifierName}
              onChange={(e) => setVerifierName(e.target.value)}
              placeholder="Verifier name (optional)"
              className="input"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading || otp.length !== 6}
              onClick={() =>
                postAction(
                  {
                    action: "verify_handover",
                    otp,
                    verifierName: verifierName.trim() || undefined,
                  },
                  "Handover verified! Order completed and listing marked SOLD."
                )
              }
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Verify Handover OTP
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                postAction(
                  { action: "regenerate_otp", type: "HANDOVER" },
                  "Handover OTP regenerated."
                )
              }
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Regenerate Handover OTP
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-zinc-100 pt-4">
        <label className="block text-xs font-medium text-rose-700">
          Cancel Order (restores RESERVED device to PUBLISHED)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation..."
            className="input"
          />
          <button
            type="button"
            disabled={loading || cancelReason.trim().length < 3}
            onClick={() =>
              postAction(
                { action: "cancel", reason: cancelReason.trim() },
                "Order cancelled."
              )
            }
            className="shrink-0 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Cancel Order
          </button>
        </div>
      </div>
    </div>
  );
}
