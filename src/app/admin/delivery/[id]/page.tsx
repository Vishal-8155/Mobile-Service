import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { AdminDeliveryPartnerControls } from "@/frontend/components/admin/AdminDeliveryPartnerControls";
import { AdminDeliveryIssueList } from "@/frontend/components/admin/AdminDeliveryIssueList";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Delivery Partner Profile",
};

type DeliveryFilter = "all" | "pending" | "in-transit" | "completed" | "failed";

export default async function AdminDeliveryPartnerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ filter?: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;
  const sp = (await searchParams) || {};
  const activeFilter: DeliveryFilter =
    sp.filter === "pending" ||
    sp.filter === "in-transit" ||
    sp.filter === "completed" ||
    sp.filter === "failed"
      ? sp.filter
      : "all";

  const partner = await prisma.user.findUnique({
    where: { id },
    include: {
      assignedDeliveries: {
        orderBy: { updatedAt: "desc" },
        include: {
          seller: { select: { shopName: true, address: true, phone: true } },
          buyer: { select: { shopName: true, address: true, phone: true } },
          events: { orderBy: { createdAt: "desc" } },
        },
      },
      reportedDeliveryIssues: {
        orderBy: { createdAt: "desc" },
        include: {
          order: { select: { id: true, orderNumber: true, productTitle: true } },
        },
      },
    },
  });

  if (!partner || partner.accountType !== "DELIVERY") {
    notFound();
  }

  const completed = partner.assignedDeliveries.filter(
    (o) => o.status === "COMPLETED"
  );
  const pendingPickups = partner.assignedDeliveries.filter(
    (o) =>
      o.status === "PICKUP_ASSIGNED" ||
      o.status === "PICKUP_VERIFICATION_PENDING"
  );
  const inTransit = partner.assignedDeliveries.filter(
    (o) => o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
  );
  const failed = partner.assignedDeliveries.filter(
    (o) => o.status === "FAILED"
  );
  const openIssues = partner.reportedDeliveryIssues.filter(
    (i) => i.status === "OPEN"
  );

  const visibleOrders = partner.assignedDeliveries.filter((o) => {
    if (activeFilter === "pending") {
      return (
        o.status === "PICKUP_ASSIGNED" ||
        o.status === "PICKUP_VERIFICATION_PENDING"
      );
    }
    if (activeFilter === "in-transit") {
      return o.status === "COLLECTED" || o.status === "HANDOVER_PENDING";
    }
    if (activeFilter === "completed") return o.status === "COMPLETED";
    if (activeFilter === "failed") return o.status === "FAILED";
    return true;
  });

  const filterTabs: Array<{ key: DeliveryFilter; label: string; count: number }> = [
    { key: "all", label: "All", count: partner.assignedDeliveries.length },
    { key: "pending", label: "Pending Pickup", count: pendingPickups.length },
    { key: "in-transit", label: "In Transit", count: inTransit.length },
    { key: "completed", label: "Completed", count: completed.length },
    { key: "failed", label: "Failed", count: failed.length },
  ];

  return (
    <AdminShell user={admin} activePath="/admin/delivery">
      <div className="space-y-6">
        <Link
          href="/admin/delivery"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Delivery Partners
        </Link>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2 flex flex-wrap items-start gap-4 rounded-2xl border border-zinc-200 bg-white p-5">
            {partner.livePhoto ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={partner.livePhoto}
                alt={partner.name}
                className="h-20 w-20 rounded-2xl border border-zinc-200 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-zinc-100 text-lg font-bold text-zinc-600">
                {partner.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-900">{partner.name}</h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    partner.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {partner.isActive ? "Active" : "Paused"}
                </span>
                {partner.bloodGroup && (
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                    Blood: {partner.bloodGroup}
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-zinc-500">
                @{partner.username}
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-zinc-600">
                {partner.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {partner.phone}
                  </span>
                )}
                {partner.altPhone && (
                  <span>Alt: {partner.altPhone}</span>
                )}
                {partner.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {partner.email}
                  </span>
                )}
              </div>
              {partner.address && (
                <p className="inline-flex items-center gap-1 text-xs text-zinc-500">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {partner.address}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-zinc-200 bg-white p-5 sm:grid-cols-6 md:grid-cols-2">
            <div>
              <p className="text-[11px] text-zinc-500">Assigned Total</p>
              <p className="tabular-nums text-lg font-bold text-zinc-900">
                {partner.assignedDeliveries.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Pending Pickups</p>
              <p className="tabular-nums text-lg font-bold text-amber-600">
                {pendingPickups.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">In Transit</p>
              <p className="tabular-nums text-lg font-bold text-zinc-900">
                {inTransit.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Completed</p>
              <p className="tabular-nums text-lg font-bold text-emerald-700">
                {completed.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Failed</p>
              <p className="tabular-nums text-lg font-bold text-rose-700">
                {failed.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Open Issues</p>
              <p className="tabular-nums text-lg font-bold text-amber-700">
                {openIssues.length}
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <AdminDeliveryPartnerControls
            partner={{
              id: partner.id,
              name: partner.name,
              username: partner.username,
              phone: partner.phone,
              altPhone: partner.altPhone,
              email: partner.email,
              address: partner.address,
              bloodGroup: partner.bloodGroup,
              livePhoto: partner.livePhoto,
              isActive: partner.isActive,
            }}
          />
        </section>

        <AdminDeliveryIssueList
          title="Delivery Issues Reported by Rider"
          issues={partner.reportedDeliveryIssues.map((iss) => ({
            id: iss.id,
            orderId: iss.orderId,
            orderNumber: iss.order.orderNumber,
            productTitle: iss.order.productTitle,
            stage: iss.stage,
            issueType: iss.issueType,
            description: iss.description,
            markedFailed: iss.markedFailed,
            status: iss.status,
            adminNote: iss.adminNote,
            resolvedBy: iss.resolvedBy,
            resolvedAt: iss.resolvedAt ? iss.resolvedAt.toISOString() : null,
            createdAt: iss.createdAt.toISOString(),
          }))}
        />

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-zinc-900">
              Assigned Orders, OTP Verification Status &amp; Complete Timeline ({visibleOrders.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {filterTabs.map((tab) => (
                <Link
                  key={tab.key}
                  href={
                    tab.key === "all"
                      ? `/admin/delivery/${partner.id}`
                      : `/admin/delivery/${partner.id}?filter=${tab.key}`
                  }
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    activeFilter === tab.key
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  {tab.label} ({tab.count})
                </Link>
              ))}
            </div>
          </div>
          {visibleOrders.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No deliveries match this filter for this partner.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {visibleOrders.map((ord) => {
                const oStyle = ORDER_STATUS_STYLES[ord.status];
                return (
                  <div key={ord.id} className="space-y-2.5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/admin/orders/${ord.id}`}
                          className="text-sm font-bold text-zinc-900 hover:underline"
                        >
                          {ord.productTitle} ({ord.orderNumber})
                        </Link>
                        <p className="text-xs text-zinc-600">
                          Pickup Seller: <strong>{ord.seller.shopName}</strong>
                          {ord.seller.phone ? ` (${ord.seller.phone})` : ""} → Drop Buyer:{" "}
                          <strong>{ord.buyer.shopName}</strong>
                          {ord.buyer.phone ? ` (${ord.buyer.phone})` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-xs font-bold text-zinc-900">
                          {formatINR(ord.buyerTotal || ord.price + ord.deliveryFee + ord.platformFee)}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${oStyle.badgeClass}`}
                        >
                          {oStyle.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {ord.deliveryAcceptedAt && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                          Accepted: {formatIST(ord.deliveryAcceptedAt)}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                          ord.pickupVerifiedAt
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {ord.pickupVerifiedAt ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        Pickup OTP:{" "}
                        {ord.pickupVerifiedAt
                          ? `Verified (${formatIST(ord.pickupVerifiedAt)})`
                          : "Pending"}
                      </span>
                      {ord.inTransitAt && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                          In Transit: {formatIST(ord.inTransitAt)}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                          ord.handoverVerifiedAt
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-zinc-100 text-zinc-600"
                        }`}
                      >
                        {ord.handoverVerifiedAt ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        Handover OTP:{" "}
                        {ord.handoverVerifiedAt
                          ? `Verified (${formatIST(ord.handoverVerifiedAt)})`
                          : "Pending"}
                      </span>
                      {ord.deliveryFailedAt && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                          Failed: {formatIST(ord.deliveryFailedAt)}
                          {ord.failureReason ? ` (${ord.failureReason})` : ""}
                        </span>
                      )}
                    </div>

                    {ord.events.length > 0 && (
                      <div className="space-y-1 border-l-2 border-zinc-200 pl-3 text-[11px] text-zinc-600">
                        {ord.events.map((ev) => (
                          <p key={ev.id}>
                            <span className="font-medium text-zinc-800">{ev.message}</span>{" "}
                            <span className="text-zinc-400">({formatIST(ev.createdAt)})</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
