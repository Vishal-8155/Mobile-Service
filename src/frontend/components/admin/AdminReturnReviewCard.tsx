"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";

interface PartnerOption {
  id: string;
  name: string;
  phone: string | null;
  isOnline: boolean;
}

export function AdminReturnReviewCard({
  orderId,
  returnStatus,
  returnReason,
  returnNotes,
  returnPhotoUrl,
  returnConditionPhotoUrl,
  deliveryPartners,
  currentReturnPartnerId,
}: {
  orderId: string;
  returnStatus: string;
  returnReason?: string | null;
  returnNotes?: string | null;
  returnPhotoUrl?: string | null;
  returnConditionPhotoUrl?: string | null;
  deliveryPartners: PartnerOption[];
  currentReturnPartnerId?: string | null;
}) {
  const router = useRouter();
  const [partnerId, setPartnerId] = useState(
    currentReturnPartnerId || deliveryPartners[0]?.id || ""
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (returnStatus === "NONE") return null;

  async function handleAction(action: "APPROVE" | "REJECT") {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          deliveryPartnerId: action === "APPROVE" ? partnerId : undefined,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update return request");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating return request");
    } finally {
      setBusy(false);
    }
  }

  async function handleInspection(decision: "COMPLETE" | "REJECT") {
    if (decision === "REJECT" && !note.trim()) {
      setError("Add an inspection note explaining the rejection.");
      return;
    }
    const message = decision === "COMPLETE"
      ? "Complete this return? This records the buyer refund and seller payout clawback."
      : "Reject this return after inspection?";
    if (!window.confirm(message)) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/return/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: note.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save inspection outcome.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while saving inspection outcome. Check the return status before retrying.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4 text-amber-700" />
          <h2 className="text-sm font-bold text-amber-950">
            7-Day Return Request — {returnStatus.replace(/_/g, " ")}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-1">
          <p className="font-semibold text-zinc-900">Buyer Reason</p>
          <p className="text-zinc-700">{returnReason || "—"}</p>
          {returnNotes && (
            <p className="text-zinc-500">Notes: {returnNotes}</p>
          )}
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-3.5 flex flex-wrap gap-4">
          {returnPhotoUrl ? (
            <div>
              <p className="mb-1 font-semibold text-zinc-700">Buyer Photo</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={returnPhotoUrl}
                alt="Buyer return photo"
                className="h-16 w-16 rounded-lg border border-zinc-200 object-cover"
              />
            </div>
          ) : (
            <p className="text-zinc-500">No photo uploaded by buyer.</p>
          )}
          {returnConditionPhotoUrl && (
            <div>
              <p className="mb-1 font-semibold text-emerald-800">
                Delivery Live Condition Photo
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={returnConditionPhotoUrl}
                alt="Delivery live condition"
                className="h-16 w-16 rounded-lg border border-emerald-200 object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {returnStatus === "PICKED_UP" && (
        <div className="space-y-3 border-t border-amber-200 pt-3">
          <h3 className="text-sm font-bold text-zinc-900">Return inspection</h3>
          <p className="text-xs text-zinc-700">Inspect the returned device and review the photos before recording an outcome. Completion records a refund and seller payout clawback; it does not itself transfer money.</p>
          <label htmlFor="return-inspection-note" className="block text-xs font-medium text-zinc-700">Inspection note (required for rejection)</label>
          <textarea id="return-inspection-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="input" rows={3} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => handleInspection("COMPLETE")} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Complete return</button>
            <button type="button" disabled={busy} onClick={() => handleInspection("REJECT")} className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject after inspection</button>
          </div>
        </div>
      )}
      {(returnStatus === "REQUESTED" || returnStatus === "APPROVED") && (
        <div className="space-y-3 border-t border-amber-200 pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Assign Delivery Partner for Return Pickup
              </label>
              <select
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                className="input"
              >
                <option value="">Select delivery partner</option>
                {deliveryPartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.isOnline ? "Online" : "Offline"})
                    {p.phone ? ` • ${p.phone}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Admin Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason or instructions"
                className="input"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !partnerId}
              onClick={() => handleAction("APPROVE")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {busy ? "Processing..." : "Approve Return & Assign Pickup"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction("REJECT")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject Return
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
