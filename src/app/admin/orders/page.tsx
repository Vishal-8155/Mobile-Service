import type { Metadata } from "next";
import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { formatDuration, formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Order Management",
};

const FILTER_OPTIONS = [
  { value: "", label: "All Orders" },
  { value: "ACTIVE", label: "Active (In Progress)" },
  { value: "RECEIVED", label: "Received" },
  { value: "PICKUP_ASSIGNED", label: "Pickup Assigned" },
  { value: "PICKUP_VERIFICATION_PENDING", label: "Pickup Verify Pending" },
  { value: "COLLECTED", label: "Collected" },
  { value: "HANDOVER_PENDING", label: "Handover Pending" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "RETURNS", label: "Return Requests" },
  { value: "ISSUES", label: "Open Delivery Issues" },
];

const PAGE_SIZE = 50;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const [admin, sp] = await Promise.all([requireAdminPage(), searchParams]);
  const status = sp.status?.trim() || "";
  const q = sp.q?.trim() || "";
  const page = Math.max(1, Number.parseInt(sp.page || "1", 10) || 1);

  const where: Prisma.OrderWhereInput = {
    ...(status === "ACTIVE"
      ? { status: { notIn: ["COMPLETED", "CANCELLED"] } }
      : status === "ISSUES"
        ? { deliveryIssues: { some: { status: "OPEN" } } }
        : status === "RETURNS"
        ? { returnStatus: { not: "NONE" } }
        : status && status in ORDER_STATUS_STYLES
          ? { status: status as OrderStatus }
          : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { productTitle: { contains: q, mode: "insensitive" } },
            { buyer: { shopName: { contains: q, mode: "insensitive" } } },
            { seller: { shopName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [totalCount, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        buyer: { select: { shopName: true } },
        seller: { select: { shopName: true } },
      },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <AdminShell user={admin} activePath="/admin/orders">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-zinc-900">Orders &amp; Tracking</h1>
              <Link
                href="/admin/tracking"
                prefetch
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                OTP Tracking View
              </Link>
            </div>
            <p className="text-xs text-zinc-500">
              Assign pickups and verify 6-digit COD OTPs
            </p>
          </div>

          <form method="GET" action="/admin/orders" className="flex w-full flex-wrap gap-2 sm:w-auto">
            <select
              name="status"
              defaultValue={status}
              className="input w-full sm:w-48"
            >
              {FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Order #, device, shop..."
              className="input min-w-0 flex-1 sm:w-56"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Filter
            </button>
          </form>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="space-y-3 md:hidden">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              No matching orders found.
            </div>
          ) : (
            orders.map((ord) => {
              const oStyle = ORDER_STATUS_STYLES[ord.status];
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-zinc-900">
                        {ord.orderNumber}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                        {ord.productTitle}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {ord.ram}/{ord.storage} • {ord.condition}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${oStyle.badgeClass}`}
                    >
                      {oStyle.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-600">
                    <span>
                      {ord.seller.shopName} → {ord.buyer.shopName}
                    </span>
                    <span className="tabular-nums font-bold text-zinc-900">
                      {formatINR(ord.price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] text-zinc-500">
                    <span>
                      {formatIST(ord.createdAt)} •{" "}
                      <span className="font-medium text-emerald-700">
                        {ord.handoverVerifiedAt
                          ? `Delivered in ${formatDuration(ord.createdAt, ord.handoverVerifiedAt)}`
                          : ord.status === "CANCELLED"
                            ? "Cancelled"
                            : `Elapsed: ${formatDuration(ord.createdAt)}`}
                      </span>
                    </span>
                    <Link
                      href={`/admin/orders/${ord.id}`}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Device</th>
                <th className="px-4 py-3 font-semibold">Seller → Buyer</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((ord) => {
                const oStyle = ORDER_STATUS_STYLES[ord.status];
                return (
                  <tr key={ord.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-mono font-semibold text-zinc-900">
                      {ord.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-900">{ord.productTitle}</p>
                      <p className="text-zinc-500">
                        {ord.ram}/{ord.storage} • {ord.condition}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {ord.seller.shopName} → {ord.buyer.shopName}
                    </td>
                    <td className="tabular-nums px-4 py-3 font-bold text-zinc-900">
                      {formatINR(ord.price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${oStyle.badgeClass}`}
                      >
                        {oStyle.label}
                      </span>
                      {ord.returnStatus !== "NONE" && (
                        <span className="ml-1.5 inline-block rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Return: {ord.returnStatus.replace(/_/g, " ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      <p>{formatIST(ord.createdAt)}</p>
                      <p className="text-[11px] font-medium text-emerald-700">
                        {ord.handoverVerifiedAt
                          ? `Delivered in ${formatDuration(ord.createdAt, ord.handoverVerifiedAt)}`
                          : ord.status === "CANCELLED"
                            ? "Cancelled"
                            : `Elapsed: ${formatDuration(ord.createdAt)}`}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    No matching orders found.
                  </td>
                </tr>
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
                  href={`/admin/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}&page=${page - 1}`}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium hover:bg-zinc-50"
                >
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}&page=${page + 1}`}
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
