"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

export type DeliveryIssueItem = {
  id: string;
  orderId: string;
  orderNumber?: string;
  productTitle?: string;
  stage: string;
  issueType: string;
  description: string;
  markedFailed: boolean;
  status: "OPEN" | "RESOLVED";
  adminNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporter?: { name: string; username: string | null } | null;
};

function formatIstLocal(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const REASON_LABELS: Record<string, string> = {
  SHOP_CLOSED: "Shop Closed",
  CUSTOMER_UNAVAILABLE: "Customer Unavailable",
  WRONG_ADDRESS: "Wrong Address",
  DEVICE_MISMATCH: "Device Mismatch",
  DEVICE_DAMAGED: "Device Damaged",
  OTP_ISSUE: "OTP Verification Issue",
  OTHER: "Other Issue",
};

export function AdminDeliveryIssueList({
  issues,
  title = "Reported Delivery Issues",
}: {
  issues: DeliveryIssueItem[];
  title?: string;
}) {
  const router = useRouter();
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(issueId: string) {
    setResolvingId(issueId);
    setError(null);
    try {
      const note = notesById[issueId]?.trim();
      const res = await fetch(`/api/admin/delivery-issues/${issueId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RESOLVED",
          ...(note ? { adminNote: note } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to resolve delivery issue");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while resolving issue.");
    } finally {
      setResolvingId(null);
    }
  }

  if (issues.length === 0) {
    return (
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-bold text-zinc-900">{title} (0)</h2>
        <p className="mt-2 text-xs text-zinc-500">
          No delivery issues reported.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-zinc-900">
          {title} ({issues.length})
        </h2>
        <span className="text-[11px] font-medium text-zinc-500">
          Open: {issues.filter((i) => i.status === "OPEN").length}
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {issues.map((issue) => {
          const isOpen = issue.status === "OPEN";
          const isBusy = resolvingId === issue.id;
          return (
            <div
              key={issue.id}
              className={`rounded-xl border p-4 text-xs ${
                isOpen
                  ? "border-amber-200 bg-amber-50/50"
                  : "border-zinc-200 bg-zinc-50/60"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        isOpen
                          ? "border-amber-300 bg-amber-100 text-amber-900"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isOpen ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {issue.status}
                    </span>
                    <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                      {issue.stage}
                    </span>
                    <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-800">
                      {REASON_LABELS[issue.issueType] || issue.issueType}
                    </span>
                    {issue.markedFailed && (
                      <span className="rounded-full border border-rose-200 bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                        MARKED FAILED
                      </span>
                    )}
                  </div>
                  {issue.orderNumber && (
                    <p className="text-[11px] font-medium text-zinc-700">
                      Order:{" "}
                      <Link
                        href={`/admin/orders/${issue.orderId}`}
                        className="font-mono font-semibold text-emerald-700 hover:underline"
                      >
                        {issue.orderNumber}
                      </Link>
                      {issue.productTitle ? ` • ${issue.productTitle}` : ""}
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-zinc-400">
                  {formatIstLocal(issue.createdAt)}
                </span>
              </div>

              <p className="mt-2 text-zinc-800">{issue.description}</p>

              {issue.reporter && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  Reported by {issue.reporter.name}
                  {issue.reporter.username
                    ? ` (@${issue.reporter.username})`
                    : ""}
                </p>
              )}

              {isOpen ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
                  <input
                    type="text"
                    value={notesById[issue.id] || ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [issue.id]: e.target.value,
                      }))
                    }
                    placeholder="Admin resolution note (optional)..."
                    className="input !flex-1 min-w-[200px] bg-white"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleResolve(issue.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Resolve Issue
                  </button>
                </div>
              ) : (
                <div className="mt-2 border-t border-zinc-200/80 pt-2 text-[11px] text-zinc-600">
                  Resolved by <strong>{issue.resolvedBy || "Admin"}</strong>
                  {issue.resolvedAt
                    ? ` on ${formatIstLocal(issue.resolvedAt)}`
                    : ""}
                  {issue.adminNote ? ` — Note: "${issue.adminNote}"` : ""}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
