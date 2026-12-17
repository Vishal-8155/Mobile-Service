import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ShieldCheck, Store } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { CONDITION_LABELS, formatINR } from "@/backend/lib/format";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";
import { formatDateIST } from "@/backend/lib/time";
import { normalizeMemorySpec } from "@/backend/lib/validation";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { AdminListingReviewActions } from "@/frontend/components/admin/AdminListingReviewActions";
import { ImageCarousel } from "@/frontend/components/ImageCarousel";
import { PRODUCT_STATUS_STYLES } from "@/frontend/components/status";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review Listing — Admin",
};

export default async function AdminListingReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [admin, { id }] = await Promise.all([requireAdminPage(), params]);

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      brand: { select: { name: true } },
      seller: {
        select: {
          id: true,
          name: true,
          shopName: true,
          username: true,
          phone: true,
        },
      },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!product) {
    notFound();
  }

  const statusStyle = PRODUCT_STATUS_STYLES[product.status];
  const billingPhotoUrl = product.billingPhoto
    ? resolveProductImageUrl(product.billingPhoto, product.slug)
    : null;

  return (
    <AdminShell user={admin} activePath="/admin/listings">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <Link
              href="/admin/listings"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Marketplace Listings
            </Link>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl">
                {product.title}
              </h1>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
              >
                {statusStyle.label}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              {product.brand.name} • {product.modelName} • Listed{" "}
              {formatDateIST(product.createdAt)}
            </p>
          </div>
          <span className="tabular-nums text-xl font-bold text-emerald-700 sm:text-2xl">
            {formatINR(product.price)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Customer-view zoomable photo & video gallery */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-3 sm:p-4">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Uploaded Photos ({product.images.length}) — Click image to zoom
              </p>
              <ImageCarousel
                images={product.images.map((img) => ({ id: img.id, url: img.url }))}
                videos={product.videos}
                title={product.title}
                slug={product.slug}
              />
            </div>
          </div>

          {/* Right: Specs, IMEI/Billing, Seller, Description, Actions */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Device Specifications
              </p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-zinc-500">RAM / Storage</dt>
                  <dd className="font-semibold text-zinc-900">
                    {normalizeMemorySpec(product.ram)} /{" "}
                    {normalizeMemorySpec(product.storage)}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Network / Condition</dt>
                  <dd className="font-semibold text-zinc-900">
                    {product.networkType} • {CONDITION_LABELS[product.condition]}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Usage Duration</dt>
                  <dd className="font-medium text-zinc-900">
                    {product.usageDuration || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Buying / Mfg Date</dt>
                  <dd className="font-medium text-zinc-900">
                    {product.buyingDate ? formatDateIST(product.buyingDate) : "—"} /{" "}
                    {product.manufacturingDate
                      ? formatDateIST(product.manufacturingDate)
                      : "—"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-2.5 text-xs">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                IMEI &amp; Billing Proof
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-zinc-500">IMEI (Last 4)</p>
                  <p className="font-mono font-semibold text-zinc-900">
                    {product.imeiLast4
                      ? `**** **** **** ${product.imeiLast4}`
                      : "Not provided"}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Status: {product.imeiCheckStatus}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Original Invoice</p>
                  <p className="font-semibold text-zinc-900">
                    {product.hasBilling ? "Available" : "No"}
                  </p>
                  {product.billNumber && (
                    <p className="font-mono text-[11px] text-zinc-600">
                      Bill #{product.billNumber}
                    </p>
                  )}
                </div>
              </div>
              {billingPhotoUrl && (
                <a
                  href={billingPhotoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Uploaded Billing / Invoice Photo
                </a>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-1 text-xs">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <Store className="h-3.5 w-3.5 text-zinc-600" />
                Seller Shop Details
              </p>
              <Link
                href={`/admin/users/${product.seller.id}`}
                className="inline-block font-semibold text-zinc-900 hover:text-emerald-700 hover:underline"
              >
                {product.seller.shopName} ({product.seller.name})
              </Link>
              <p className="text-zinc-600">
                @{product.seller.username}
                {product.seller.phone ? ` • ${product.seller.phone}` : ""}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-2 text-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Seller Description &amp; Technical Details
              </p>
              <p className="whitespace-pre-line text-zinc-800">{product.description}</p>
              {product.specifications && (
                <p className="border-t border-zinc-100 pt-2 font-mono text-[11px] text-zinc-600">
                  {product.specifications}
                </p>
              )}
            </div>

            <AdminListingReviewActions
              productId={product.id}
              currentStatus={product.status}
              initialNote={product.verificationNote}
            />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
