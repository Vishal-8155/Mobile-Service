"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileText,
  ShieldCheck,
  Store,
  X,
  XCircle,
} from "lucide-react";
import type { ProductCondition, ProductStatus } from "@prisma/client";
import { CONDITION_LABELS, formatINR } from "@/backend/lib/format";
import { PRODUCT_STATUS_STYLES } from "@/frontend/components/status";

export interface AdminReviewListingItem {
  id: string;
  slug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  networkType: string;
  usageDuration: string | null;
  buyingDateLabel: string | null;
  manufacturingDateLabel: string | null;
  hasBilling: boolean;
  billNumber: string | null;
  billingPhoto: string | null;
  imeiLast4: string | null;
  imeiCheckStatus: string;
  verificationNote: string | null;
  price: number;
  condition: ProductCondition;
  description: string;
  specifications: string | null;
  status: ProductStatus;
  createdAtLabel: string;
  brandName: string;
  seller: {
    id: string;
    name: string;
    shopName: string;
    username: string;
    phone: string | null;
  };
  images: string[];
}

export function AdminListingReviewButton({
  listing,
}: {
  listing: AdminReviewListingItem;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [note, setNote] = useState(listing.verificationNote || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusStyle = PRODUCT_STATUS_STYLES[listing.status];
  const photos = listing.images;
  const activePhoto = photos[activePhotoIdx] || photos[0] || "";

  async function handleStatusChange(status: "PUBLISHED" | "REJECTED" | "ARCHIVED") {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/listings/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to update listing status");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error while updating listing status");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setActivePhotoIdx(0);
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
      >
        <Eye className="h-3.5 w-3.5" />
        Review
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`review-title-${listing.id}`}
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id={`review-title-${listing.id}`}
                    className="truncate text-base font-bold text-zinc-900"
                  >
                    {listing.title}
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
                  >
                    {statusStyle.label}
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  {listing.brandName} • {listing.modelName} • Listed {listing.createdAtLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Close review modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {/* Photos */}
                <div className="space-y-2.5">
                  <p className="font-semibold uppercase tracking-wider text-zinc-500">
                    Uploaded Photos ({photos.length})
                  </p>
                  <div className="aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                    {activePhoto ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={activePhoto}
                        alt={listing.title}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-zinc-400">
                        No photos uploaded
                      </div>
                    )}
                  </div>
                  {photos.length > 1 && (
                    <div className="grid grid-cols-5 gap-2">
                      {photos.map((url, idx) => (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`aspect-square overflow-hidden rounded-lg border-2 ${
                            idx === activePhotoIdx
                              ? "border-emerald-600"
                              : "border-zinc-200 opacity-75 hover:opacity-100"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`${listing.title} photo ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Specs & Metadata */}
                <div className="space-y-4">
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold uppercase tracking-wider text-zinc-500">
                        Device Specifications
                      </span>
                      <span className="tabular-nums text-base font-bold text-emerald-700">
                        {formatINR(listing.price)}
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div>
                        <dt className="text-zinc-500">RAM / Storage</dt>
                        <dd className="font-semibold text-zinc-900">
                          {listing.ram} / {listing.storage}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Network / Condition</dt>
                        <dd className="font-semibold text-zinc-900">
                          {listing.networkType} • {CONDITION_LABELS[listing.condition]}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Usage Duration</dt>
                        <dd className="font-medium text-zinc-900">
                          {listing.usageDuration || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Buying / Mfg Date</dt>
                        <dd className="font-medium text-zinc-900">
                          {listing.buyingDateLabel || "—"} / {listing.manufacturingDateLabel || "—"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-zinc-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      IMEI &amp; Billing Proof
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-zinc-500">IMEI (Last 4)</p>
                        <p className="font-mono font-semibold text-zinc-900">
                          {listing.imeiLast4 ? `**** **** **** ${listing.imeiLast4}` : "Not provided"}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Status: {listing.imeiCheckStatus}
                        </p>
                      </div>
                      <div>
                        <p className="text-zinc-500">Original Invoice</p>
                        <p className="font-semibold text-zinc-900">
                          {listing.hasBilling ? "Available" : "No"}
                        </p>
                        {listing.billNumber && (
                          <p className="font-mono text-[11px] text-zinc-600">
                            Bill #{listing.billNumber}
                          </p>
                        )}
                      </div>
                    </div>
                    {listing.billingPhoto && (
                      <a
                        href={listing.billingPhoto}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View Uploaded Billing / Invoice Photo
                      </a>
                    )}
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-1">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-zinc-500">
                      <Store className="h-3.5 w-3.5 text-zinc-600" />
                      Seller Shop Details
                    </p>
                    <p className="font-semibold text-zinc-900">
                      {listing.seller.shopName} ({listing.seller.name})
                    </p>
                    <p className="text-zinc-600">
                      @{listing.seller.username}
                      {listing.seller.phone ? ` • ${listing.seller.phone}` : ""}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="font-semibold uppercase tracking-wider text-zinc-500">
                  Seller Description &amp; Technical Details
                </p>
                <p className="whitespace-pre-line text-zinc-800">{listing.description}</p>
                {listing.specifications && (
                  <p className="border-t border-zinc-200 pt-2 font-mono text-[11px] text-zinc-600">
                    {listing.specifications}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-zinc-700">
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
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3">
              <Link
                href={`/admin/listings/${listing.id}/edit`}
                className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Edit Listing
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                {listing.status !== "REJECTED" && listing.status !== "SOLD" && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleStatusChange("REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </button>
                )}
                {listing.status !== "PUBLISHED" && listing.status !== "SOLD" && listing.status !== "RESERVED" && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleStatusChange("PUBLISHED")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {loading ? "Saving..." : "Approve & Publish"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
