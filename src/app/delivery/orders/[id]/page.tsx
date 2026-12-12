import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, MapPin, Phone } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryPage } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { buildGoogleMapsDirectionsUrl } from "@/backend/lib/maps";
import { formatDuration, formatIST } from "@/backend/lib/time";
import { DeliveryShell } from "@/frontend/components/delivery/DeliveryShell";
import { DeliveryAcceptSheet } from "@/frontend/components/delivery/DeliveryAcceptSheet";
import { DeliveryOtpForm } from "@/frontend/components/delivery/DeliveryOtpForm";
import { DeliveryReturnPickupForm } from "@/frontend/components/delivery/DeliveryReturnPickupForm";
import { DeliveryStatusAndIssueCard } from "@/frontend/components/delivery/DeliveryStatusAndIssueCard";
import { OrderProgressStepper } from "@/frontend/components/OrderProgressStepper";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Delivery Order",
};

export default async function DeliveryOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireDeliveryPage();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      seller: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
      buyer: {
        select: {
          shopName: true,
          name: true,
          phone: true,
          address: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
      events: { orderBy: { createdAt: "desc" } },
      deliveryIssues: { orderBy: { createdAt: "desc" } },
    },
  });

  if (
    !order ||
    (order.deliveryPartnerId !== user.id && order.returnDeliveryPartnerId !== user.id)
  ) {
    notFound();
  }

  const oStyle = ORDER_STATUS_STYLES[order.status];
  const needsAccept = order.status === "PICKUP_ASSIGNED";
  const needsPickupOtp = order.status === "PICKUP_VERIFICATION_PENDING";
  const needsHandoverOtp =
    order.status === "COLLECTED" || order.status === "HANDOVER_PENDING";

  const canSeeBuyerDetails =
    Boolean(order.pickupVerifiedAt) ||
    order.status === "COLLECTED" ||
    order.status === "HANDOVER_PENDING" ||
    order.status === "COMPLETED";

  const pickupMap = buildGoogleMapsDirectionsUrl(order.seller);
  const dropMap = canSeeBuyerDetails
    ? buildGoogleMapsDirectionsUrl(order.buyer)
    : null;

  return (
    <DeliveryShell user={user} activePath="/delivery">
      <div className="space-y-6">
        <Link
          href="/delivery"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Assigned Deliveries
        </Link>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              {order.productImage && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={order.productImage}
                  alt={order.productTitle}
                  className="h-16 w-16 shrink-0 rounded-xl border border-zinc-200 object-cover"
                />
              )}
              <div>
                <p className="font-mono text-xs text-zinc-500">
                  {order.orderNumber}
                </p>
                <h1 className="mt-1 text-xl font-bold text-zinc-900">
                  {order.productTitle}
                </h1>
                <p className="text-xs text-zinc-500">
                  {order.brandName} • {order.ram} / {order.storage} •{" "}
                  {order.condition}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Placed: {formatIST(order.createdAt)} •{" "}
                  <span className="font-medium text-emerald-700">
                    {order.handoverVerifiedAt
                      ? `Delivered in ${formatDuration(order.createdAt, order.handoverVerifiedAt)}`
                      : `Elapsed: ${formatDuration(order.createdAt)}`}
                  </span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-zinc-500">
                  {order.deliveryAcceptedAt && (
                    <span>Accepted: {formatIST(order.deliveryAcceptedAt)}</span>
                  )}
                  {order.pickupVerifiedAt && (
                    <span>• Picked Up: {formatIST(order.pickupVerifiedAt)}</span>
                  )}
                  {order.inTransitAt && (
                    <span>• In Transit: {formatIST(order.inTransitAt)}</span>
                  )}
                  {order.deliveryFailedAt && (
                    <span className="font-medium text-rose-700">
                      • Failed: {formatIST(order.deliveryFailedAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${oStyle.badgeClass}`}
              >
                {oStyle.label}
              </span>
              <p className="tabular-nums mt-2 text-base font-bold text-zinc-900">
                Collect COD:{" "}
                {formatINR(
                  order.buyerTotal ||
                    order.price + order.deliveryFee + order.platformFee
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-zinc-50 p-4 space-y-1">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">
                1. Pickup Details (Seller)
              </p>
              <p className="font-semibold text-zinc-900">
                {order.seller.shopName}
              </p>
              <p className="text-zinc-600">Contact: {order.seller.name}</p>
              <p className="text-zinc-600">{order.seller.address || "—"}</p>
              <p className="text-[11px] text-zinc-500">
                Pickup OTP:{" "}
                <span className="font-semibold text-zinc-800">
                  {order.pickupVerifiedAt
                    ? `Verified (${formatIST(order.pickupVerifiedAt)} IST)`
                    : "Pending"}
                </span>
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {order.seller.phone && (
                  <a
                    href={`tel:${order.seller.phone}`}
                    className="inline-flex items-center gap-1 font-medium text-zinc-800 underline"
                  >
                    <Phone className="h-3 w-3" />
                    {order.seller.phone}
                  </a>
                )}
                {pickupMap && (
                  <a
                    href={pickupMap}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                  >
                    <MapPin className="h-3 w-3" />
                    Get Directions (Google Maps)
                  </a>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-zinc-50 p-4 space-y-1">
              <p className="font-semibold uppercase tracking-wider text-zinc-500">
                2. Handover Details (Buyer)
              </p>
              {canSeeBuyerDetails ? (
                <>
                  <p className="font-semibold text-zinc-900">
                    {order.buyer.shopName}
                  </p>
                  <p className="text-zinc-600">Contact: {order.buyer.name}</p>
                  <p className="text-zinc-600">{order.buyer.address || "—"}</p>
                  <p className="text-[11px] text-zinc-500">
                    Handover OTP:{" "}
                    <span className="font-semibold text-zinc-800">
                      {order.handoverVerifiedAt
                        ? `Verified (${formatIST(order.handoverVerifiedAt)} IST)`
                        : "Pending"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {(order.buyerPhone || order.buyer.phone) && (
                      <a
                        href={`tel:${order.buyerPhone || order.buyer.phone}`}
                        className="inline-flex items-center gap-1 font-medium text-zinc-800 underline"
                      >
                        <Phone className="h-3 w-3" />
                        {order.buyerPhone || order.buyer.phone}
                      </a>
                    )}
                    {dropMap && (
                      <a
                        href={dropMap}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                      >
                        <MapPin className="h-3 w-3" />
                        Get Directions (Google Maps)
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-start gap-2 pt-1 text-zinc-500">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-1">
                    <p className="font-semibold text-zinc-800">
                      Locked until Seller Pickup OTP is verified
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Complete Step 1 (verify Seller Pickup OTP) to unlock the Buyer&apos;s shop address, phone number, and Google Maps directions.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <OrderProgressStepper status={order.status} />

        {needsAccept && (
          <DeliveryAcceptSheet
            orderId={order.id}
            orderNumber={order.orderNumber}
            sellerShop={order.seller.shopName}
            sellerAddress={order.seller.address}
          />
        )}

        {needsPickupOtp && (
          <DeliveryOtpForm orderId={order.id} step="PICKUP" />
        )}

        {needsHandoverOtp && (
          <DeliveryOtpForm orderId={order.id} step="HANDOVER" />
        )}

        <DeliveryStatusAndIssueCard
          orderId={order.id}
          status={order.status}
          issues={order.deliveryIssues.map((iss) => ({
            id: iss.id,
            stage: iss.stage,
            issueType: iss.issueType,
            description: iss.description,
            markedFailed: iss.markedFailed,
            status: iss.status,
            adminNote: iss.adminNote,
            createdAtFormatted: formatIST(iss.createdAt),
            resolvedAtFormatted: iss.resolvedAt ? formatIST(iss.resolvedAt) : null,
          }))}
        />

        {order.status === "FAILED" && order.failureReason && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <span className="font-bold">Failure Reason:</span> {order.failureReason}
          </div>
        )}

        {order.returnDeliveryPartnerId === user.id &&
          order.returnStatus === "PICKUP_ASSIGNED" && (
            <DeliveryReturnPickupForm orderId={order.id} />
          )}

        {order.status === "COMPLETED" && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Delivery completed and handover verified on{" "}
            {order.handoverVerifiedAt ? formatIST(order.handoverVerifiedAt) : ""}{" "}
            IST.
          </div>
        )}

        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">
            Delivery Timeline
          </h2>
          <div className="space-y-3">
            {order.events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-4 border-l-2 border-emerald-500 pl-3 text-xs"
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
        </div>
      </div>
    </DeliveryShell>
  );
}
