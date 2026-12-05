import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { safeDecryptOtp } from "@/backend/lib/security";
import { formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Delivery Partner Profile",
};

export default async function AdminDeliveryPartnerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;

  const partner = await prisma.user.findUnique({
    where: { id },
    include: {
      assignedDeliveries: {
        orderBy: { updatedAt: "desc" },
        include: {
          seller: { select: { shopName: true, address: true } },
          buyer: { select: { shopName: true, address: true } },
          events: { orderBy: { createdAt: "desc" }, take: 3 },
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
  const pending = partner.assignedDeliveries.filter(
    (o) => o.status !== "COMPLETED" && o.status !== "CANCELLED"
  );
  const password = safeDecryptOtp(partner.passwordEnc);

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
                @{partner.username} • Password: {password || "—"}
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

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-zinc-200 bg-white p-5 text-center md:grid-cols-1 md:text-left">
            <div>
              <p className="text-[11px] text-zinc-500">Assigned Total</p>
              <p className="tabular-nums text-lg font-bold text-zinc-900">
                {partner.assignedDeliveries.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Pending / Active</p>
              <p className="tabular-nums text-lg font-bold text-amber-600">
                {pending.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Completed</p>
              <p className="tabular-nums text-lg font-bold text-emerald-700">
                {completed.length}
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-zinc-900">
            Assigned Orders, OTP Verification Status &amp; Timeline ({partner.assignedDeliveries.length})
          </h2>
          {partner.assignedDeliveries.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No deliveries assigned to this partner yet.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {partner.assignedDeliveries.map((ord) => {
                const oStyle = ORDER_STATUS_STYLES[ord.status];
                return (
                  <div key={ord.id} className="space-y-2 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/admin/orders/${ord.id}`}
                          className="text-sm font-bold text-zinc-900 hover:underline"
                        >
                          {ord.productTitle} ({ord.orderNumber})
                        </Link>
                        <p className="text-xs text-zinc-500">
                          Pickup: {ord.seller.shopName} → Drop: {ord.buyer.shopName}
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

                    <div className="flex flex-wrap gap-3 text-[11px]">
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
