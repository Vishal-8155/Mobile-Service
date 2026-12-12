import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { formatDuration, formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { AdminOrderActions } from "@/frontend/components/admin/AdminOrderActions";
import { AdminReturnReviewCard } from "@/frontend/components/admin/AdminReturnReviewCard";
import { AdminDeliveryIssueList } from "@/frontend/components/admin/AdminDeliveryIssueList";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Manage Order",
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;

  const [order, deliveryPartners] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: {
        buyer: { select: { id: true, name: true, shopName: true, phone: true } },
        seller: { select: { id: true, name: true, shopName: true, phone: true } },
        events: { orderBy: { createdAt: "desc" } },
        otpEvents: { orderBy: { createdAt: "desc" } },
        deliveryIssues: {
          orderBy: { createdAt: "desc" },
          include: {
            reporter: { select: { name: true, username: true } },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { accountType: "DELIVERY", isActive: true },
      orderBy: [{ isOnline: "desc" }, { name: "asc" }],
      select: { id: true, name: true, phone: true, isOnline: true },
    }),
  ]);

  if (!order) {
    notFound();
  }

  const oStyle = ORDER_STATUS_STYLES[order.status];

  return (
    <AdminShell user={admin} activePath="/admin/orders">
      <div className="space-y-6">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-zinc-500">{order.orderNumber}</p>
              <h1 className="mt-1 text-xl font-bold text-zinc-900">
                {order.productTitle}
              </h1>
              <p className="text-xs text-zinc-500">
                {order.brandName} • {order.ram} • {order.storage} • {order.condition}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${oStyle.badgeClass}`}
              >
                {oStyle.label}
              </span>
              <p className="tabular-nums mt-2 text-xl font-bold text-zinc-900">
                {formatINR(order.price)} Base
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Buyer Payable: {formatINR(order.buyerTotal || order.price + order.deliveryFee + order.platformFee)} • Seller Receivable: {formatINR(order.sellerPayout || Math.max(0, order.price - order.platformFee))}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <p className="text-[11px] font-medium text-zinc-500">Order Placed</p>
              <p className="mt-0.5 font-semibold text-zinc-900">
                {formatIST(order.createdAt)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-zinc-500">Rider Accepted</p>
              <p className="mt-0.5 font-semibold text-zinc-900">
                {order.deliveryAcceptedAt
                  ? formatIST(order.deliveryAcceptedAt)
                  : "Pending"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-zinc-500">Pickup Verified</p>
              <p className="mt-0.5 font-semibold text-zinc-900">
                {order.pickupVerifiedAt
                  ? formatIST(order.pickupVerifiedAt)
                  : "Pending"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-zinc-500">In Transit</p>
              <p className="mt-0.5 font-semibold text-zinc-900">
                {order.inTransitAt ? formatIST(order.inTransitAt) : "Pending"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-zinc-500">Delivered At</p>
              <p className="mt-0.5 font-semibold text-zinc-900">
                {order.handoverVerifiedAt
                  ? formatIST(order.handoverVerifiedAt)
                  : "Pending"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-zinc-500">
                {order.handoverVerifiedAt ? "Delivery Time" : "Elapsed Time"}
              </p>
              <p className="mt-0.5 font-semibold text-emerald-700">
                {formatDuration(
                  order.createdAt,
                  order.handoverVerifiedAt ?? new Date()
                )}
              </p>
            </div>
          </div>

          {order.deliveryFailedAt && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <span className="font-semibold">
                Delivery Marked Failed ({formatIST(order.deliveryFailedAt)}):
              </span>{" "}
              {order.failureReason || "No failure reason specified"}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-zinc-50 p-3.5">
              <p className="font-semibold text-zinc-500">Seller</p>
              <p className="mt-1 font-semibold text-zinc-900">{order.seller.shopName}</p>
              <p className="text-zinc-600">
                {order.seller.name} {order.seller.phone ? `• ${order.seller.phone}` : ""}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-3.5">
              <p className="font-semibold text-zinc-500">Buyer</p>
              <p className="mt-1 font-semibold text-zinc-900">{order.buyer.shopName}</p>
              <p className="text-zinc-600">
                {order.buyer.name}{" "}
                {order.buyerPhone || order.buyer.phone
                  ? `• ${order.buyerPhone || order.buyer.phone}`
                  : ""}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-3.5">
              <p className="font-semibold text-zinc-500">Verification State</p>
              <p className="mt-1 text-zinc-700">
                Pickup:{" "}
                {order.pickupVerifiedAt
                  ? `Verified (${order.pickupVerifiedBy})`
                  : `Pending (${order.pickupOtpAttempts}/5 attempts)`}
              </p>
              <p className="text-zinc-700">
                Handover:{" "}
                {order.handoverVerifiedAt
                  ? `Verified (${order.handoverVerifiedBy})`
                  : order.handoverOtpEnc
                    ? `Pending (${order.handoverOtpAttempts}/5 attempts)`
                    : "Not generated"}
              </p>
            </div>
          </div>
        </div>

        <AdminReturnReviewCard
          orderId={order.id}
          returnStatus={order.returnStatus}
          returnReason={order.returnReason}
          returnNotes={order.returnNotes}
          returnPhotoUrl={order.returnPhotoUrl}
          returnConditionPhotoUrl={order.returnConditionPhotoUrl}
          deliveryPartners={deliveryPartners}
          currentReturnPartnerId={order.returnDeliveryPartnerId}
        />

        <AdminOrderActions
          orderId={order.id}
          status={order.status}
          pickupPersonName={order.pickupPersonName}
          deliveryPartners={deliveryPartners}
          currentPartnerId={order.deliveryPartnerId}
        />

        <AdminDeliveryIssueList
          title="Reported Delivery Issues"
          issues={order.deliveryIssues.map((iss) => ({
            id: iss.id,
            orderId: iss.orderId,
            stage: iss.stage,
            issueType: iss.issueType,
            description: iss.description,
            markedFailed: iss.markedFailed,
            status: iss.status,
            adminNote: iss.adminNote,
            resolvedBy: iss.resolvedBy,
            resolvedAt: iss.resolvedAt ? iss.resolvedAt.toISOString() : null,
            createdAt: iss.createdAt.toISOString(),
            reporter: iss.reporter,
          }))}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">Order Timeline</h2>
            <div className="space-y-3">
              {order.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 border-l-2 border-emerald-500 pl-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-zinc-900">{ev.message}</p>
                    {ev.actorName && (
                      <p className="text-[11px] text-zinc-500">By {ev.actorName}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-zinc-400">
                    {formatIST(ev.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              OTP Audit Log ({order.otpEvents.length})
            </h2>
            {order.otpEvents.length === 0 ? (
              <p className="text-xs text-zinc-500">No OTP attempts recorded yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100 text-xs">
                {order.otpEvents.map((log) => (
                  <div key={log.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {log.type} OTP —{" "}
                        <span
                          className={
                            log.success ? "text-emerald-700" : "text-rose-700"
                          }
                        >
                          {log.success ? "Verified" : "Failed"}
                        </span>
                      </p>
                      <p className="text-zinc-500">
                        {log.verifierName || "Admin"} • IP {log.ipAddress || "—"}
                      </p>
                    </div>
                    <span className="text-zinc-400">{formatIST(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
