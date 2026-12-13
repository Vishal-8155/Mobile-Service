import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone, Truck } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireShopPage } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopOrderFilter,
} from "@/backend/lib/company-shop";
import { formatINR } from "@/backend/lib/format";
import { safeDecryptOtp } from "@/backend/lib/security";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { ShopOtpCard } from "@/frontend/components/shop/ShopOtpCard";

export const metadata: Metadata = {
  title: "Order & Pickup OTP | Company Shop",
};

export const dynamic = "force-dynamic";

export default async function ShopOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireShopPage();
  const { id } = await params;
  const companyShop = await ensureCompanyShopUser();

  const order = await prisma.order.findFirst({
    where: {
      id,
      ...getCompanyShopOrderFilter(companyShop.id),
    },
    include: {
      product: {
        include: {
          brand: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
      buyer: {
        select: { id: true, name: true, shopName: true, phone: true, address: true },
      },
      deliveryPartner: {
        select: { id: true, name: true, phone: true },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const canShowPickupOtp =
    !order.pickupVerifiedAt &&
    ["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"].includes(
      order.status
    ) &&
    Boolean(order.pickupOtpEnc) &&
    Boolean(order.pickupOtpExpiresAt) &&
    new Date() <= (order.pickupOtpExpiresAt as Date);

  const decryptedOtp =
    canShowPickupOtp && order.pickupOtpEnc
      ? safeDecryptOtp(order.pickupOtpEnc)
      : null;

  return (
    <ShopShell user={user} shopName={companyShop.shopName} activePath="/shop">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders &amp; OTP
        </Link>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-zinc-700">
                Order #{order.id.slice(-8).toUpperCase()}
              </span>
              <h1 className="mt-2 text-xl font-bold text-zinc-900">
                {order.product?.title || order.productTitle}
              </h1>
              <p className="text-xs text-zinc-500">
                {order.brandName} • {order.product?.modelName || "Device"} •{" "}
                {order.product?.ram || order.ram} / {order.product?.storage || order.storage} •{" "}
                {formatINR(order.product?.price ?? order.price)}
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {order.status}
            </span>
          </div>

          {canShowPickupOtp ? (
            <ShopOtpCard
              orderId={order.id}
              initialOtp={decryptedOtp}
              initialExpiresAt={order.pickupOtpExpiresAt?.toISOString() ?? null}
            />
          ) : (
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
              {order.pickupVerifiedAt
                ? `Seller Pickup OTP verified on ${new Date(
                    order.pickupVerifiedAt
                  ).toLocaleString("en-IN")}. Device is with the delivery flow.`
                : "Pickup OTP is not currently active for this order."}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 p-4 text-xs">
              <p className="font-semibold text-zinc-900">Assigned Delivery Partner</p>
              {order.deliveryPartner ? (
                <div className="mt-2 space-y-1 text-zinc-600">
                  <p className="flex items-center gap-1.5 font-medium text-zinc-800">
                    <Truck className="h-3.5 w-3.5 text-emerald-600" />
                    {order.deliveryPartner.name}
                  </p>
                  {order.deliveryPartner.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-zinc-400" />
                      {order.deliveryPartner.phone}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-amber-700">
                  No delivery partner assigned yet. Admin will assign a rider shortly.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 p-4 text-xs">
              <p className="font-semibold text-zinc-900">Buyer Shop</p>
              <div className="mt-2 space-y-1 text-zinc-600">
                <p className="font-medium text-zinc-800">{order.buyer.shopName}</p>
                {order.buyer.phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-zinc-400" />
                    {order.buyer.phone}
                  </p>
                )}
                {order.buyer.address && (
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span>{order.buyer.address}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShopShell>
  );
}
