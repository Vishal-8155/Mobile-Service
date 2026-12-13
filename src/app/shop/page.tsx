import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, MapPin, Package, Phone, PlusCircle, Smartphone, Truck } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireShopPage } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopOrderFilter,
  getCompanyShopSellerFilter,
} from "@/backend/lib/company-shop";
import { formatINR } from "@/backend/lib/format";
import { safeDecryptOtp } from "@/backend/lib/security";
import { ShopShell } from "@/frontend/components/shop/ShopShell";
import { ShopOtpCard } from "@/frontend/components/shop/ShopOtpCard";

export const metadata: Metadata = {
  title: "Company Shop Dashboard",
};

export const dynamic = "force-dynamic";

const ORDER_STATUS_LABELS: Record<string, string> = {
  RECEIVED: "Order Received",
  PICKUP_ASSIGNED: "Rider Assigned",
  PICKUP_VERIFICATION_PENDING: "Pickup OTP Pending",
  COLLECTED: "Picked Up (In Transit)",
  HANDOVER_PENDING: "Out for Delivery",
  COMPLETED: "Delivered",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export default async function ShopDashboardPage() {
  const user = await requireShopPage();
  const companyShop = await ensureCompanyShopUser();

  const [publishedCount, reservedCount, orders, recentProducts] = await Promise.all([
    prisma.product.count({
      where: {
        ...getCompanyShopSellerFilter(companyShop.id),
        status: "PUBLISHED",
      },
    }),
    prisma.product.count({
      where: {
        ...getCompanyShopSellerFilter(companyShop.id),
        status: "RESERVED",
      },
    }),
    prisma.order.findMany({
      where: getCompanyShopOrderFilter(companyShop.id),
      include: {
        product: {
          select: {
            id: true,
            title: true,
            modelName: true,
            ram: true,
            storage: true,
            price: true,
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
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.product.findMany({
      where: getCompanyShopSellerFilter(companyShop.id),
      include: {
        brand: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const pendingPickups = orders.filter((o) =>
    ["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"].includes(o.status)
  );
  const inTransitCount = orders.filter((o) =>
    ["COLLECTED", "HANDOVER_PENDING"].includes(o.status)
  ).length;
  const completedCount = orders.filter((o) => o.status === "COMPLETED").length;

  const missingProfile = !companyShop.phone || !companyShop.address;

  return (
    <ShopShell user={user} shopName={companyShop.shopName} activePath="/shop">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              {companyShop.shopName}
            </h1>
            <p className="text-sm text-zinc-500">
              List company-owned mobiles and share Seller Pickup OTPs when riders arrive.
            </p>
          </div>
          <Link
            href="/shop/listings/new"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add Mobile
          </Link>
        </div>

        {missingProfile && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Complete your Company Shop Pickup Profile</p>
                <p className="text-xs text-amber-800">
                  Add a pickup phone number, shop address, and Google Maps pin so Delivery
                  Partners know where to collect sold devices.
                </p>
              </div>
            </div>
            <Link
              href="/shop/profile"
              className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Setup Shop Profile
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-xs text-zinc-500">Available Stock</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">{publishedCount}</p>
            <p className="mt-0.5 text-[11px] text-zinc-400">{reservedCount} reserved</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <p className="text-xs text-emerald-800">Pending Pickups</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {pendingPickups.length}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-700/80">Pickup OTP active</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-xs text-zinc-500">In Transit</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">{inTransitCount}</p>
            <p className="mt-0.5 text-[11px] text-zinc-400">With delivery partner</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <p className="text-xs text-zinc-500">Delivered</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">{completedCount}</p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Completed orders</p>
          </div>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">
              Active Orders &amp; Seller Pickup OTPs
            </h2>
            <span className="text-xs text-zinc-500">
              {orders.length} total order{orders.length === 1 ? "" : "s"}
            </span>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-zinc-300" />
              <p className="mt-2 text-sm font-medium text-zinc-700">
                No orders for Company Shop mobiles yet
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                List a mobile in Company Shop and once a shop owner buys it, the Pickup
                OTP will appear right here.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {orders.map((order) => {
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
                  <div
                    key={order.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-700">
                            #{order.id.slice(-8).toUpperCase()}
                          </span>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {ORDER_STATUS_LABELS[order.status] || order.status}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-zinc-900">
                          {order.product?.title || order.productTitle}
                        </h3>
                        <p className="text-xs text-zinc-500">
                          {order.product?.ram || order.ram} / {order.product?.storage || order.storage} •{" "}
                          {formatINR(order.product?.price ?? order.price)}
                        </p>
                      </div>
                      <Link
                        href={`/shop/orders/${order.id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    <div className="grid gap-2 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600 sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-zinc-800">Buyer Shop</p>
                        <p>{order.buyer.shopName}</p>
                        {order.buyer.address && (
                          <p className="mt-0.5 flex items-start gap-1 text-[11px] text-zinc-500">
                            <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{order.buyer.address}</span>
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-zinc-800">Delivery Partner</p>
                        {order.deliveryPartner ? (
                          <>
                            <p className="flex items-center gap-1">
                              <Truck className="h-3 w-3 text-emerald-600" />
                              {order.deliveryPartner.name}
                            </p>
                            {order.deliveryPartner.phone && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500">
                                <Phone className="h-3 w-3" />
                                {order.deliveryPartner.phone}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-amber-700">Waiting for Admin assignment</p>
                        )}
                      </div>
                    </div>

                    {canShowPickupOtp ? (
                      <ShopOtpCard
                        orderId={order.id}
                        initialOtp={decryptedOtp}
                        initialExpiresAt={order.pickupOtpExpiresAt?.toISOString() ?? null}
                      />
                    ) : (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600">
                        {order.pickupVerifiedAt
                          ? `Picked up from Company Shop on ${new Date(
                              order.pickupVerifiedAt
                            ).toLocaleString("en-IN")}`
                          : "Pickup OTP no longer active for this order."}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">Recent Inventory</h2>
            <Link
              href="/shop/listings"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View all listings →
            </Link>
          </div>
          {recentProducts.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
              No mobiles listed yet. Click &ldquo;Add Mobile&rdquo; to publish your first
              company device.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentProducts.map((p) => (
                <Link
                  key={p.id}
                  href={`/shop/listings`}
                  className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3 hover:border-emerald-300"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100">
                    {p.images[0]?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.images[0].url}
                        alt={p.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Smartphone className="h-5 w-5 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-zinc-900">
                      {p.title}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {p.ram} / {p.storage} • {formatINR(p.price)}
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                    {p.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </ShopShell>
  );
}
