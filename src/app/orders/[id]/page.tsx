import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { isAdminRole, requireActivePageUser } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { isReturnWindowOpen } from "@/backend/lib/order-ledger";
import { encryptOtp, generateOtpCode, safeDecryptOtp } from "@/backend/lib/security";
import { formatDuration, formatIST } from "@/backend/lib/time";
import { AppHeader } from "@/frontend/components/AppHeader";
import { BuyerOrderCancelAndReturn } from "@/frontend/components/BuyerOrderCancelAndReturn";
import { OrderProgressStepper } from "@/frontend/components/OrderProgressStepper";
import { ORDER_STATUS_STYLES } from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Order Details",
};

async function issueFreshOtp(
  orderId: string,
  kind: "PICKUP" | "HANDOVER"
): Promise<{ otp: string; expiresAt: Date }> {
  const otp = generateOtpCode();
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await prisma.order.update({
    where: { id: orderId },
    data:
      kind === "PICKUP"
        ? { pickupOtpEnc: encryptOtp(otp), pickupOtpExpiresAt: expiresAt }
        : { handoverOtpEnc: encryptOtp(otp), handoverOtpExpiresAt: expiresAt },
  });
  return { otp, expiresAt };
}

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
  const canSellerSeePickup =
    isSeller &&
    !order.pickupVerifiedAt &&
    order.status !== "CANCELLED" &&
    order.status !== "COMPLETED";
  const canBuyerSeeHandover =
    isBuyer &&
    !order.handoverVerifiedAt &&
    order.status !== "CANCELLED" &&
    order.status !== "COMPLETED";

  const now = new Date();
  let pickupOtpCode = canSellerSeePickup
    ? safeDecryptOtp(order.pickupOtpEnc)
    : null;
  let pickupExpiresAt = order.pickupOtpExpiresAt;
  const pickupMissingOrExpired =
    !order.pickupOtpEnc || !order.pickupOtpExpiresAt || now > order.pickupOtpExpiresAt;
  if (canSellerSeePickup && pickupMissingOrExpired) {
    const fresh = await issueFreshOtp(order.id, "PICKUP");
    pickupOtpCode = fresh.otp;
    pickupExpiresAt = fresh.expiresAt;
  }

  let handoverOtpCode = canBuyerSeeHandover
    ? safeDecryptOtp(order.handoverOtpEnc)
    : null;
  let handoverExpiresAt = order.handoverOtpExpiresAt;
  const handoverMissingOrExpired =
    !order.handoverOtpEnc || !order.handoverOtpExpiresAt || now > order.handoverOtpExpiresAt;
  if (canBuyerSeeHandover && handoverMissingOrExpired) {
    const fresh = await issueFreshOtp(order.id, "HANDOVER");
    handoverOtpCode = fresh.otp;
    handoverExpiresAt = fresh.expiresAt;
  }

  const canReturnWithin7Days = isReturnWindowOpen({
    status: order.status,
    handoverVerifiedAt: order.handoverVerifiedAt,
  });

  const returnPickupOtpCode =
    (isBuyer || isAdmin) && order.returnStatus === "PICKUP_ASSIGNED"
      ? safeDecryptOtp(order.returnPickupOtpEnc)
      : null;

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
              <p className="mt-1 text-[11px] text-zinc-500">
                Placed: {formatIST(order.createdAt)} •{" "}
                <span className="font-medium text-emerald-700">
                  {order.handoverVerifiedAt
                    ? `Delivered in ${formatDuration(order.createdAt, order.handoverVerifiedAt)} (${formatIST(order.handoverVerifiedAt)})`
                    : order.status === "CANCELLED"
                      ? "Cancelled"
                      : `Elapsed: ${formatDuration(order.createdAt)}`}
                </span>
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle.badgeClass}`}
              >
                {statusStyle.label}
              </span>
              <p className="tabular-nums mt-2 text-xl font-bold text-zinc-900">
                {formatINR(
                  isBuyer && !isAdmin
                    ? order.buyerTotal || order.price + order.deliveryFee + order.platformFee
                    : isSeller && !isAdmin
                      ? order.sellerPayout || Math.max(0, order.price - order.platformFee)
                      : order.price
                )}{" "}
                <span className="text-xs font-medium text-zinc-500">
                  {isBuyer && !isAdmin
                    ? "Total Payable (COD)"
                    : isSeller && !isAdmin
                      ? "Total Receivable"
                      : "Base COD"}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2 text-xs">
            {(isBuyer || isAdmin) && (
              <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="font-semibold text-zinc-900">Buyer Payable Breakdown</p>
                <div className="flex justify-between text-zinc-600">
                  <span>Product Price</span>
                  <span className="tabular-nums">{formatINR(order.price)}</span>
                </div>
                {order.promoDiscount > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Monthly Sale Discount</span>
                    <span className="tabular-nums">-{formatINR(order.promoDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>+ Delivery Fee</span>
                  <span className="tabular-nums">+{formatINR(order.deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>+ Platform Fee</span>
                  <span className="tabular-nums">+{formatINR(order.platformFee)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-1 font-bold text-zinc-900">
                  <span>Total Payable</span>
                  <span className="tabular-nums text-emerald-700">
                    {formatINR(order.buyerTotal || order.price + order.deliveryFee + order.platformFee)}
                  </span>
                </div>
              </div>
            )}

            {(isSeller || isAdmin) && (
              <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="font-semibold text-zinc-900">Seller Receivable Breakdown</p>
                <div className="flex justify-between text-zinc-600">
                  <span>Product Price</span>
                  <span className="tabular-nums">{formatINR(order.price)}</span>
                </div>
                {order.promoDiscount > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Monthly Sale Discount</span>
                    <span className="tabular-nums">-{formatINR(order.promoDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>- Platform Fee</span>
                  <span className="tabular-nums text-rose-700">-{formatINR(order.platformFee)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-1 font-bold text-zinc-900">
                  <span>Total Receivable</span>
                  <span className="tabular-nums text-emerald-700">
                    {formatINR(order.sellerPayout || Math.max(0, order.price - order.platformFee))}
                  </span>
                </div>
              </div>
            )}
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

        <OrderProgressStepper status={order.status} />

        <BuyerOrderCancelAndReturn
          orderId={order.id}
          status={order.status}
          hasPickupVerified={Boolean(order.pickupVerifiedAt)}
          isBuyer={isBuyer}
          isAdmin={isAdmin}
          canReturnWithin7Days={canReturnWithin7Days}
          returnStatus={order.returnStatus}
          returnReason={order.returnReason}
          returnNotes={order.returnNotes}
          returnPhotoUrl={order.returnPhotoUrl}
          returnPickupOtp={returnPickupOtpCode}
          returnConditionPhotoUrl={order.returnConditionPhotoUrl}
        />

        {pickupOtpCode && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Seller Pickup OTP
            </div>
            <p className="mt-1 text-xs text-emerald-800">
              Share this 6-digit OTP with the TRADe pickup person so they can verify collection on their portal.
            </p>
            <div className="mt-3 rounded-xl border border-emerald-300 bg-white px-4 py-3">
              <p className="font-mono text-2xl font-bold tracking-[0.35em] text-zinc-900">
                {pickupOtpCode}
              </p>
              {pickupExpiresAt && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  Valid until {formatIST(pickupExpiresAt)} IST
                </p>
              )}
            </div>
          </div>
        )}

        {handoverOtpCode && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Delivery / Handover OTP
            </div>
            <p className="mt-1 text-xs text-emerald-800">
              Share this 6-digit OTP with the TRADe delivery person after inspecting the phone and paying COD so they can mark your order received.
            </p>
            <div className="mt-3 rounded-xl border border-emerald-300 bg-white px-4 py-3">
              <p className="font-mono text-2xl font-bold tracking-[0.35em] text-zinc-900">
                {handoverOtpCode}
              </p>
              {handoverExpiresAt && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  Valid until {formatIST(handoverExpiresAt)} IST
                </p>
              )}
            </div>
          </div>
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
