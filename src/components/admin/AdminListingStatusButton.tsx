"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminListingStatusButton({
  productId,
  currentStatus,
}: {
  productId: string;
  currentStatus: "PUBLISHED" | "ARCHIVED";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const nextStatus = currentStatus === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED";

  async function handleToggle() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/listings/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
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
