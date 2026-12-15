import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { CONDITION_LABELS, formatINR } from "@/backend/lib/format";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";
import { normalizeMemorySpec } from "@/backend/lib/validation";
import { formatDateIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { AdminListingDeleteButton } from "@/frontend/components/admin/AdminListingDeleteButton";
import { AdminListingReviewButton } from "@/frontend/components/admin/AdminListingReviewButton";
import { AdminListingStatusButton } from "@/frontend/components/admin/AdminListingStatusButton";
import { ProductThumb } from "@/frontend/components/ProductThumb";
import { PRODUCT_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Marketplace Listings",
};

const PAGE_SIZE = 50;

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const [admin, sp] = await Promise.all([requireAdminPage(), searchParams]);
  const page = Math.max(1, Number.parseInt(sp.page || "1", 10) || 1);

  const pendingOnly = sp.status === "pending";
  const where = pendingOnly ? { status: "PENDING_VERIFICATION" as const } : {};
  const [totalCount, listings] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        brand: { select: { name: true } },
        seller: { select: { id: true, name: true, shopName: true, username: true, phone: true } },
        images: { orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <AdminShell user={admin} activePath="/admin/listings">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              Marketplace Listings
            </h1>
            <p className="text-sm text-zinc-500">
              Central catalog devices with private original listing shop attribution.
            </p>
          </div>
          <Link
            href="/admin/listings/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            + Add Mobile to Inventory
          </Link>
        </div>

        <nav aria-label="Listing filters" className="flex gap-2 text-xs font-semibold">
          <Link href="/admin/listings" className="rounded-lg border border-zinc-200 bg-white px-3 py-2">All listings</Link>
          <Link href="/admin/listings?status=pending" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">Awaiting review</Link>
        </nav>
        {/* Mobile & Tablet Cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
          {listings.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              No listings in the central catalog yet.
            </div>
          ) : (
            listings.map((item) => {
              const style = PRODUCT_STATUS_STYLES[item.status];
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <ProductThumb
                      src={resolveProductImageUrl(item.images[0]?.url, item.slug)}
                      alt={item.title}
                      className="h-12 w-12 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-zinc-900">
                          {item.title}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${style.badgeClass}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        {normalizeMemorySpec(item.ram)} / {normalizeMemorySpec(item.storage)} •{" "}
                        {CONDITION_LABELS[item.condition]}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="text-zinc-600">{item.seller.shopName}</span>
                        <span className="tabular-nums font-bold text-zinc-900">
                          {formatINR(item.price)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 border-t border-zinc-100 pt-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                    <AdminListingReviewButton
                      listing={{
                        id: item.id,
                        slug: item.slug,
                        title: item.title,
                        modelName: item.modelName,
                        ram: item.ram,
                        storage: item.storage,
                        networkType: item.networkType,
                        usageDuration: item.usageDuration,
                        buyingDateLabel: item.buyingDate ? formatDateIST(item.buyingDate) : null,
                        manufacturingDateLabel: item.manufacturingDate
                          ? formatDateIST(item.manufacturingDate)
                          : null,
                        hasBilling: item.hasBilling,
                        billNumber: item.billNumber,
                        billingPhoto: item.billingPhoto
                          ? resolveProductImageUrl(item.billingPhoto, item.slug)
                          : null,
                        imeiLast4: item.imeiLast4,
                        imeiCheckStatus: item.imeiCheckStatus,
                        verificationNote: item.verificationNote,
                        price: item.price,
                        condition: item.condition,
                        description: item.description,
                        specifications: item.specifications,
                        status: item.status,
                        createdAtLabel: formatDateIST(item.createdAt),
                        brandName: item.brand.name,
                        seller: item.seller,
                        images: item.images.map((img) =>
                          resolveProductImageUrl(img.url, item.slug)
                        ),
                      }}
                    />
                    <Link
                      href={`/admin/listings/${item.id}/edit`}
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      Edit
                    </Link>
                    <AdminListingDeleteButton
                      productId={item.id}
                      productTitle={item.title}
                      disabled={item.status === "RESERVED"}
                    />
                    {(item.status === "PENDING_VERIFICATION" ||
                      item.status === "PUBLISHED" ||
                      item.status === "ARCHIVED" ||
                      item.status === "REJECTED") && (
                      <AdminListingStatusButton
                        productId={item.id}
                        currentStatus={item.status}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white lg:block">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Mobile</th>
                <th className="px-4 py-3 font-semibold">Original Listing Shop</th>
                <th className="px-4 py-3 font-semibold">Specs &amp; Condition</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Listed</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {listings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    No listings in the central catalog yet.
                  </td>
                </tr>
              ) : (
                listings.map((item) => {
                  const style = PRODUCT_STATUS_STYLES[item.status];
                  return (
                    <tr key={item.id} className="hover:bg-zinc-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb
                            src={resolveProductImageUrl(item.images[0]?.url, item.slug)}
                            alt={item.title}
                            className="h-10 w-10 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold text-zinc-900">{item.title}</p>
                            <p className="text-[11px] text-zinc-500">
                              {item.brand.name} • {item.modelName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/users/${item.seller.id}`}
                          prefetch
                          className="font-semibold text-zinc-900 hover:text-emerald-700 hover:underline"
                        >
                          {item.seller.shopName}
                        </Link>
                        <p className="text-[11px] text-zinc-500">
                          {item.seller.name} (@{item.seller.username})
                        </p>
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        {normalizeMemorySpec(item.ram)} / {normalizeMemorySpec(item.storage)} •{" "}
                        {CONDITION_LABELS[item.condition]}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-semibold text-zinc-900">
                        {formatINR(item.price)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.badgeClass}`}
                        >
                          {style.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-zinc-500">
                        {formatDateIST(item.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-grid grid-cols-[repeat(2,max-content)] gap-1.5 xl:inline-flex xl:flex-nowrap xl:items-center xl:justify-end">
                          <AdminListingReviewButton
                            listing={{
                              id: item.id,
                              slug: item.slug,
                              title: item.title,
                              modelName: item.modelName,
                              ram: item.ram,
                              storage: item.storage,
                              networkType: item.networkType,
                              usageDuration: item.usageDuration,
                              buyingDateLabel: item.buyingDate
                                ? formatDateIST(item.buyingDate)
                                : null,
                              manufacturingDateLabel: item.manufacturingDate
                                ? formatDateIST(item.manufacturingDate)
                                : null,
                              hasBilling: item.hasBilling,
                              billNumber: item.billNumber,
                              billingPhoto: item.billingPhoto
                                ? resolveProductImageUrl(item.billingPhoto, item.slug)
                                : null,
                              imeiLast4: item.imeiLast4,
                              imeiCheckStatus: item.imeiCheckStatus,
                              verificationNote: item.verificationNote,
                              price: item.price,
                              condition: item.condition,
                              description: item.description,
                              specifications: item.specifications,
                              status: item.status,
                              createdAtLabel: formatDateIST(item.createdAt),
                              brandName: item.brand.name,
                              seller: item.seller,
                              images: item.images.map((img) =>
                                resolveProductImageUrl(img.url, item.slug)
                              ),
                            }}
                          />
                          <Link
                            href={`/admin/listings/${item.id}/edit`}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50"
                          >
                            Edit
                          </Link>
                          <AdminListingDeleteButton
                            productId={item.id}
                            productTitle={item.title}
                            disabled={item.status === "RESERVED"}
                          />
                          {(item.status === "PENDING_VERIFICATION" ||
                            item.status === "PUBLISHED" ||
                            item.status === "ARCHIVED" ||
                            item.status === "REJECTED") && (
                            <AdminListingStatusButton
                              productId={item.id}
                              currentStatus={item.status}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-zinc-600">
            <span>
              Page {page} of {totalPages} ({totalCount} total)
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/admin/listings?status=${pendingOnly ? "pending" : ""}&page=${page - 1}`}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium hover:bg-zinc-50"
                >
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/listings?status=${pendingOnly ? "pending" : ""}&page=${page + 1}`}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium hover:bg-zinc-50"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
