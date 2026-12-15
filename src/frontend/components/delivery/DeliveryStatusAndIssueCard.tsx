"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Truck } from "lucide-react";

const ISSUE_OPTIONS = [
  { value: "SHOP_CLOSED", label: "Shop Closed / Shutter Down" },
  { value: "CUSTOMER_UNAVAILABLE", label: "Seller / Buyer Unavailable" },
  { value: "WRONG_ADDRESS", label: "Incorrect Address or Location" },
  { value: "DEVICE_MISMATCH", label: "Device / IMEI / Spec Mismatch" },
  { value: "DEVICE_DAMAGED", label: "Device Damage Found" },
  { value: "OTP_ISSUE", label: "OTP Not Received / Verification Issue" },
  { value: "OTHER", label: "Other Operational Issue" },
] as const;

export interface DeliveryIssueItem {
  id: string;
  stage: string;
  issueType: string;
  description: string;
  markedFailed: boolean;
  status: string;
  adminNote: string | null;
  createdAtFormatted: string;
  resolvedAtFormatted: string | null;
}

export function DeliveryStatusAndIssueCard({
  orderId,
  status,
  issues,
}: {
  orderId: string;
  status: string;
  issues: DeliveryIssueItem[];
}) {
  const router = useRouter();
  const [markingTransit, setMarkingTransit] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueType, setIssueType] = useState<string>("SHOP_CLOSED");
  const [description, setDescription] = useState("");
  const [markAsFailed, setMarkAsFailed] = useState(false);
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canMarkInTransit = status === "COLLECTED";
  const canReportIssue =
    status === "PICKUP_ASSIGNED" ||
    status === "PICKUP_VERIFICATION_PENDING" ||
    status === "COLLECTED" ||
    status === "HANDOVER_PENDING";

  async function handleStartTransit() {
    setError(null);
    setSuccess(null);
    setMarkingTransit(true);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "IN_TRANSIT" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not mark order In Transit");
        return;
      }
      setSuccess("Status updated to In Transit / Handover Pending.");
      router.refresh();
    } catch {
      setError("Network error while updating status");
    } finally {
      setMarkingTransit(false);
    }
  }

  async function handleSubmitIssue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmittingIssue(true);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueType,
          description,
          markAsFailed,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit issue report");
        return;
      }
      setDescription("");
      setMarkAsFailed(false);
      setShowIssueForm(false);
      setSuccess(
        markAsFailed
          ? "Issue reported and delivery marked as Failed for Admin review."
          : "Delivery issue reported to Admin Operations."
      );
      router.refresh();
    } catch {
      setError("Network error while reporting issue");
    } finally {
      setSubmittingIssue(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {success}
        </div>
      )}

      {canMarkInTransit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
          <div className="text-xs">
            <p className="font-bold text-orange-950">Device Picked Up — Ready to Deliver</p>
            <p className="text-orange-800">
              Mark status as In Transit when leaving for the buyer shop so Admin &amp; Buyer know you are on the way.
            </p>
          </div>
          <button
            type="button"
            disabled={markingTransit}
            onClick={handleStartTransit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-700 disabled:opacity-50"
          >
            {markingTransit ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Truck className="h-3.5 w-3.5" />
            )}
            Mark In Transit
          </button>
        </div>
      )}

      {(canReportIssue || issues.length > 0) && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-zinc-900">
                Delivery Issues ({issues.length})
              </h2>
            </div>
            {canReportIssue && !showIssueForm && (
              <button
                type="button"
                onClick={() => setShowIssueForm(true)}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                Report Delivery Issue
              </button>
            )}
          </div>

          {showIssueForm && canReportIssue && (
            <p className="text-xs text-zinc-600">Choose the closest issue and explain what happened. If you cannot safely continue, mark the delivery failed so operations can follow up. Your details remain here if submission fails.</p>
          )}
          {showIssueForm && canReportIssue && (
            <form
              onSubmit={handleSubmitIssue}
              className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Issue Category *
                </label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="input"
                >
                  {ISSUE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Issue Details *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened at pickup, transit, or handover..."
                  className="input"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-rose-800">
                <input
                  type="checkbox"
                  checked={markAsFailed}
                  onChange={(e) => setMarkAsFailed(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-rose-600"
                />
                Cannot complete now — mark this delivery as Failed (notifies Admin)
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={submittingIssue}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {submittingIssue ? "Submitting..." : "Submit Issue Report"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowIssueForm(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {issues.length > 0 && (
            <div className="space-y-2.5">
              {issues.map((iss) => (
                <div
                  key={iss.id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900">
                      {iss.issueType.replace(/_/g, " ")} ({iss.stage})
                      {iss.markedFailed ? " • Marked Failed" : ""}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        iss.status === "RESOLVED"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {iss.status === "RESOLVED" && <CheckCircle2 className="h-3 w-3" />}
                      {iss.status}
                    </span>
                  </div>
                  <p className="text-zinc-700">{iss.description}</p>
                  {iss.adminNote && (
                    <p className="text-emerald-800">
                      <span className="font-semibold">Admin Note:</span> {iss.adminNote}
                    </p>
                  )}
                  <p className="text-[11px] text-zinc-400">
                    Reported: {iss.createdAtFormatted}
                    {iss.resolvedAtFormatted ? ` • Resolved: ${iss.resolvedAtFormatted}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
