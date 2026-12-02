"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Star, BadgeCheck, Check, X, Flag, MessageSquare } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateIN } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface ReviewRow {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedBuyer: boolean;
  status: string;
  adminReply: string | null;
  createdAt: string;
  product: { title: string; slug: string };
  customer: { name: string };
}

export default function AdminReviewsPage() {
  const { showToast } = useStore();
  const [status, setStatus] = useState("ALL");
  const [reviews, setReviews] = useState<ReviewRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/reviews?status=${status}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setReviews(d.reviews ?? []);
    }
  }, [status]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const moderate = async (reviewId: string, nextStatus?: string, adminReply?: string) => {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, status: nextStatus, adminReply }),
    });
    if (res.ok) {
      showToast("Review updated");
      load();
    }
  };

  return (
    <AdminShell title="Reviews Moderation" subtitle="Approve authentic buyer reviews, reply, or flag spam">
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {["ALL", "PENDING", "APPROVED", "REJECTED", "FLAGGED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatus(st)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
              status === st
                ? "bg-zinc-950 text-white border-zinc-950"
                : "bg-white text-zinc-600 border-zinc-200"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
          No reviews in this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div key={rev.id} className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-zinc-950">{rev.product.title}</div>
                  <div className="text-xs text-zinc-500 flex items-center gap-2 mt-0.5">
                    <span>By {rev.customer.name}</span>
                    <span>• {formatDateIN(rev.createdAt)}</span>
                    {rev.isVerifiedBuyer && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <BadgeCheck className="h-3.5 w-3.5" /> Verified Buyer
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-amber-500" />
                    ))}
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold">
                    {rev.status}
                  </span>
                </div>
              </div>

              {rev.title && <div className="text-sm font-semibold">{rev.title}</div>}
              <p className="text-sm text-zinc-700">{rev.comment}</p>
              {rev.adminReply && (
                <div className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-700">
                  <strong>Reply:</strong> {rev.adminReply}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-100 text-xs">
                <button
                  type="button"
                  onClick={() => moderate(rev.id, "APPROVED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                >
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => moderate(rev.id, "REJECTED")}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold"
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => moderate(rev.id, "FLAGGED")}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-3 py-1.5 font-semibold text-amber-800"
                >
                  <Flag className="h-3.5 w-3.5" /> Flag
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const reply = window.prompt("Official store reply:", rev.adminReply ?? "");
                    if (reply !== null) moderate(rev.id, undefined, reply);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
