"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";

export function AdminListingDeleteButton({
  productId,
  productTitle,
  disabled = false,
}: {
  productId: string;
  productTitle: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete "${productTitle}" permanently from inventory?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/listings/${productId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        window.alert(json.error || "Failed to delete listing");
        return;
      }
      router.refresh();
    } catch {
      window.alert("Network error while deleting listing");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={busy || disabled}
      title={disabled ? "Reserved listing cannot be deleted" : "Delete listing"}
      className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Trash2 className="h-3 w-3" />
      {busy ? "Deleting..." : "Delete"}
    </button>
  );
}
