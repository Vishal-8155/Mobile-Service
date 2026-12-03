import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requireActivePageUser } from "@/lib/auth";
import { formatINR } from "@/lib/format";
import { formatIST } from "@/lib/time";
import { AppHeader } from "@/components/AppHeader";
import { RevealOtp } from "@/components/RevealOtp";
import { ORDER_STATUS_STYLES } from "@/components/status";

export const metadata: Metadata = {
  title: "Order Details",
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActivePageUser();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      buyer: { select: { id: true, name: true, shopName: true, phone: true } },
      seller: { select: { id: true, name: true, shopName: true, phone: true } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) {
    notFound();
  }

  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const isAdmin = isAdminRole(user.accountType);

  if (!isBuyer && !isSeller && !isAdmin) {
    notFound();
  }

  const statusStyle = ORDER_STATUS_STYLES[order.status];
  const canSellerRevealPickup =
    isSeller &&
    !order.pickupVerifiedAt &&
    ["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"].includes(
      order.status
    );
  const canBuyerRevealHandover =
    isBuyer &&
    !order.handoverVerifiedAt &&
    ["COLLECTED", "HANDOVER_PENDING"].includes(order.status);

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Account
        </Link>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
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
                className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle.badgeClass}`}
              >
                {statusStyle.label}
              </span>
              <p className="tabular-nums mt-2 text-xl font-bold text-zinc-900">
                {formatINR(order.price)}{" "}
                <span className="text-xs font-medium text-zinc-500">COD</span>
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
            <div className="rounded-xl bg-zinc-50 p-3.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">
                Source Shop
              </p>
              {isAdmin || isSeller ? (
                <>
                  <p className="mt-1 font-semibold text-zinc-900">
                    {order.seller.shopName}
                  </p>
                  <p className="text-zinc-600">{order.seller.name}</p>
                </>
              ) : (
                <>
                  <p className="mt-1 font-semibold text-zinc-900">
                    TRADe Verified Stock
                  </p>
                  <p className="text-zinc-600">Company-managed pickup</p>
                </>
              )}
            </div>
            <div className="rounded-xl bg-zinc-50 p-3.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">
                Receiving Shop
              </p>
              {isAdmin || isBuyer ? (
                <>
                  <p className="mt-1 font-semibold text-zinc-900">
                    {order.buyer.shopName}
                  </p>
                  <p className="text-zinc-600">
                    {order.buyer.name}
                    {order.buyerPhone ? ` • ${order.buyerPhone}` : ""}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 font-semibold text-zinc-900">
                    TRADe Fulfillment
                  </p>
                  <p className="text-zinc-600">Company-managed handover</p>
                </>
              )}
            </div>
          </div>

          {order.pickupPersonName && (
            <p className="mt-3 text-xs text-zinc-600">
              Assigned Pickup Agent:{" "}
              <span className="font-semibold text-zinc-900">
                {order.pickupPersonName}
              </span>
            </p>
          )}
        </div>

        {canSellerRevealPickup && (
          <RevealOtp
            orderId={order.id}
            type="PICKUP"
            label="Seller Pickup OTP"
            hint="Share this 6-digit OTP only with the TRADe pickup agent when handing over the device."
          />
        )}

        {canBuyerRevealHandover && (
          <RevealOtp
            orderId={order.id}
            type="HANDOVER"
            label="Buyer Handover OTP"
            hint="Share this 6-digit OTP with the delivery agent only after inspecting the phone and paying COD."
          />
        )}

        {order.status === "COMPLETED" && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Order completed and handover verified on{" "}
            {order.handoverVerifiedAt ? formatIST(order.handoverVerifiedAt) : ""} IST.
          </div>
        )}

        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">
            Order Timeline
          </h2>
          <div className="space-y-3">
            {order.events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-4 border-l-2 border-emerald-500 pl-3"
              >
                <div>
                  <p className="text-xs font-medium text-zinc-900">{ev.message}</p>
                  {isAdmin && ev.actorName && (
                    <p className="text-[11px] text-zinc-500">By {ev.actorName}</p>
                  )}
                </div>
                <span className="shrink-0 text-[11px] text-zinc-400">
                  {formatIST(ev.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
