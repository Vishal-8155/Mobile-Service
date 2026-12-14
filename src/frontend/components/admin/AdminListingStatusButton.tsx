"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ProductStatus } from "@prisma/client";

export function AdminListingStatusButton({
  productId,
  currentStatus,
}: {
  productId: string;
  currentStatus: ProductStatus;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function updateStatus(status: "PUBLISHED" | "ARCHIVED" | "REJECTED") {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/listings/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  if (currentStatus === "PENDING_VERIFICATION") {
    return (
      <div className="inline-flex gap-1.5">
        <button
          type="button"
          onClick={() => updateStatus("PUBLISHED")}
          disabled={loading}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
        >
          {loading ? "..." : "Verify & Publish"}
        </button>
        <button
          type="button"
          onClick={() => updateStatus("REJECTED")}
          disabled={loading}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
        >
          Reject
        </button>
      </div>
    );
  }

  const nextStatus = currentStatus === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED";

  return (
    <button
      type="button"
      onClick={() => updateStatus(nextStatus)}
      disabled={loading}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
        currentStatus === "PUBLISHED"
          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
      }`}
    >
      {loading
        ? "Updating..."
        : currentStatus === "PUBLISHED"
          ? "Deactivate"
          : "Restore"}
    </button>
  );
}
