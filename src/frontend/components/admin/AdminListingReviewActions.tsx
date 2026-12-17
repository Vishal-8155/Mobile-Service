"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { ProductStatus } from "@prisma/client";

export function AdminListingReviewActions({
  productId,
  currentStatus,
  initialNote,
}: {
  productId: string;
  currentStatus: ProductStatus;
  initialNote: string | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStatusChange(status: "PUBLISHED" | "REJECTED" | "ARCHIVED") {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/listings/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          verificationNote: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update listing");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating listing");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-zinc-700">
          Admin Verification / Rejection Note (optional)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Photos verified, IMEI clean — or reason for rejection"
          className="input"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
        <Link
          href={`/admin/listings/${productId}/edit`}
          className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
        >
          Edit Listing
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {currentStatus !== "REJECTED" && currentStatus !== "SOLD" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => handleStatusChange("REJECTED")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" />
              Reject
            </button>
          )}
          {currentStatus === "PUBLISHED" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => handleStatusChange("ARCHIVED")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              Deactivate
            </button>
          )}
          {currentStatus !== "PUBLISHED" &&
            currentStatus !== "SOLD" &&
            currentStatus !== "RESERVED" && (
              <button
                type="button"
                disabled={loading}
                onClick={() => handleStatusChange("PUBLISHED")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {loading ? "Saving..." : "Approve & Publish"}
              </button>
            )}
        </div>
      </div>
    </div>
  );
}
