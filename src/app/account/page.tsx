import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, MapPin, PlusCircle, ShieldCheck } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { getVerifiedSession, isAdminRole, requirePageUser } from "@/backend/lib/auth";
import { formatINR } from "@/backend/lib/format";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";
import { formatDateIST, formatIST } from "@/backend/lib/time";
import { AppHeader } from "@/frontend/components/AppHeader";
import { AccountEmailCard } from "@/frontend/components/AccountEmailCard";
import { PortalPinSetupCard } from "@/frontend/components/PortalPinSetupCard";
import { ShopLocationEditor } from "@/frontend/components/ShopLocationEditor";
import { RemoveListingButton } from "@/frontend/components/RemoveListingButton";
import { SubscriptionCountdown } from "@/frontend/components/SubscriptionCountdown";
import {
  ORDER_STATUS_STYLES,
  PRODUCT_STATUS_STYLES,
  SUBSCRIPTION_STATUS_STYLES,
} from "@/frontend/components/status";

export const metadata: Metadata = {
  title: "Shop Owner Profile",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; listing?: string }>;
}) {
  const [session, sp] = await Promise.all([getVerifiedSession(), searchParams]);
  const userId = session?.sub;

  const orderSelect = {
    id: true,
    orderNumber: true,
    productId: true,
    productTitle: true,
    price: true,
    status: true,
    returnStatus: true,
    createdAt: true,
  } as const;

  const [user, listings, purchases, sales] = await Promise.all([
    requirePageUser(),
    userId
      ? prisma.product.findMany({
          where: { sellerId: userId, status: { not: "ARCHIVED" } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            slug: true,
            title: true,
            ram: true,
            storage: true,
            price: true,
            status: true,
            brand: { select: { name: true } },
            images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
          },
        })
      : Promise.resolve([]),
    userId
      ? prisma.order.findMany({
          where: { buyerId: userId },
          orderBy: { createdAt: "desc" },
          select: orderSelect,
        })
      : Promise.resolve([]),
    userId
      ? prisma.order.findMany({
          where: { sellerId: userId },
          orderBy: { createdAt: "desc" },
          select: orderSelect,
        })
      : Promise.resolve([]),
  ]);
  const showExpiredBanner =
    sp.expired === "1" ||
    (!isAdminRole(user.accountType) && !user.subscriptionActive);

  const subStyle = user.subscription
    ? SUBSCRIPTION_STATUS_STYLES[user.subscription.effectiveStatus]
    : null;

  const hasShopLocation = Boolean(
    user.address?.trim() ||
      (user.latitude != null && user.longitude != null) ||
      user.googleMapsUrl?.trim()
  );
  const hasPendingSetup = !user.hasPortalPin || !hasShopLocation;

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
        {showExpiredBanner && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">Subscription Expired or Inactive</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Your 30-day shop subscription is not active. Please contact TRADe admin to renew (₹1,999 / 30 days — ₹1,000 OFF from ₹2,999) and regain access to buying and selling.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href="https://wa.me/?text=Hi%20TRADe%20Admin%2C%20please%20renew%20my%20monthly%20shop%20subscription."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-lg bg-amber-900 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  Request Renewal via WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}

        {sp.listing === "submitted" && (
          <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Listing submitted for review. Track its status under My Listed Mobiles below.</div>
        )}
        {hasPendingSetup && (
          <section aria-labelledby="setup-heading" className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5">
            <h2 id="setup-heading" className="font-bold text-zinc-900">Get your shop ready</h2>
            <p className="mt-1 text-xs text-zinc-600">Customer View is for showing phones. Dealer Portal is for buying and selling.</p>
            <ul className="mt-3 flex flex-wrap gap-2 text-xs">
              {!user.hasPortalPin && (
                <li><a className="inline-flex rounded-lg border border-zinc-200 px-3 py-2 font-semibold text-emerald-800" href="#portal-pin">Set up your PIN</a></li>
              )}
              {!hasShopLocation && (
                <li><a className="inline-flex rounded-lg border border-zinc-200 px-3 py-2 font-semibold text-emerald-800" href="#shop-location">Add shop location</a></li>
              )}
              {!user.email && (
                <li><a className="inline-flex rounded-lg border border-zinc-200 px-3 py-2 font-semibold text-emerald-800" href="#email-alerts">Add email alerts (optional)</a></li>
              )}
            </ul>
          </section>
        )}
        <section aria-labelledby="orders-hub-heading" className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <h2 id="orders-hub-heading" className="font-bold text-zinc-900">Your orders</h2>
          <p className="mt-1 text-xs text-zinc-600">Open an order to track delivery, find your handover or pickup OTP, and view any return.</p>
          {[...purchases.map((order) => ({ ...order, side: "Buy" })), ...sales.map((order) => ({ ...order, side: "Sell" }))].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 3).map((order) => (
            <Link key={`${order.side}-${order.id}`} href={`/orders/${order.id}`} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-100 p-3 text-xs hover:bg-zinc-50">
              <span><strong>{order.side}: {order.productTitle}</strong><span className="block text-zinc-500">{order.orderNumber}</span></span>
              <span className="font-semibold text-emerald-800">{order.returnStatus !== "NONE" ? `Return: ${order.returnStatus.replace(/_/g, " ")}` : ORDER_STATUS_STYLES[order.status].label} &rarr;</span>
            </Link>
          ))}
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold"><a href="#buy-orders" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">Buy orders ({purchases.length})</a><a href="#sell-orders" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">Sell orders ({sales.length})</a><a href="#my-listings" className="rounded-lg bg-zinc-100 px-3 py-2 text-zinc-700">My listings ({listings.length})</a></div>
        </section>
        {/* Mobile Quick-Jump Strip */}
        <nav
          aria-label="Account sections"
          className="flex flex-wrap gap-1.5 md:hidden"
        >
          <a
            href="#shop-info"
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700"
          >
            Shop &amp; Plan
          </a>
          <a
            href="#portal-pin"
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700"
          >
            Portal PIN
          </a>
          <a
            href="#shop-location"
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700"
          >
            Location
          </a>
          <a
            href="#buy-orders"
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700"
          >
            Buy ({purchases.length})
          </a>
          <a
            href="#sell-orders"
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700"
          >
            Sell ({sales.length})
          </a>
        </nav>

        <div id="shop-info" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold text-zinc-900">{user.shopName}</h1>
                <p className="text-xs text-zinc-500">
                  Owner: {user.name} • @{user.username}
                  {user.phone ? ` • ${user.phone}` : ""}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                Buyer &amp; Seller
              </span>
            </div>

            {user.address && (
              <p className="mt-2.5 flex items-start gap-1.5 text-xs text-zinc-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                {user.address}
              </p>
            )}
            {user.gstNumber && (
              <p className="mt-1 text-xs text-zinc-500">
                GST: <span className="font-mono font-medium text-zinc-800">{user.gstNumber}</span>
              </p>
            )}
          </div>

          <div className="flex h-full flex-col justify-between space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                Subscription
              </h2>
              {isAdminRole(user.accountType) ? (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  Admin Access
                </span>
              ) : (
                subStyle && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${subStyle.badgeClass}`}
                  >
                    {subStyle.label}
                  </span>
                )
              )}
            </div>

            {user.subscription ? (
              <>
                <SubscriptionCountdown
                  expiryIso={user.subscription.expiryDate.toISOString()}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>
                    {user.subscription.amount === 0 ? (
                      <>
                        Plan: <strong className="text-emerald-700">1st Month FREE</strong> • Next: <span className="line-through">₹2,999</span> ₹1,999/mo
                      </>
                    ) : (
                      <>
                        Plan: <span className="line-through">₹2,999</span> {formatINR(user.subscription.amount)} / 30 days (₹1,000 OFF)
                      </>
                    )}
                  </span>
                  <span>Expires: {formatDateIST(user.subscription.expiryDate)} IST</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-500">No subscription record.</p>
            )}
          </div>
        </div>

        <div id="email-alerts"><AccountEmailCard initialEmail={user.email} /></div>

        <PortalPinSetupCard hasPortalPin={user.hasPortalPin} />

        <div id="shop-location">
          <ShopLocationEditor
            endpoint="/api/account/location"
            initialAddress={user.address}
            initialGoogleMapsUrl={user.googleMapsUrl}
            initialLatitude={user.latitude}
            initialLongitude={user.longitude}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section id="buy-orders" className="h-full rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-base font-bold text-zinc-900">
              Buy Orders ({purchases.length})
            </h2>
            {purchases.length === 0 ? (
              <p className="text-xs text-zinc-500">No purchases yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {purchases.map((ord) => {
                  const oStyle = ORDER_STATUS_STYLES[ord.status];
                  const isBlinking =
                    ord.status === "PICKUP_ASSIGNED" ||
                    ord.status === "PICKUP_VERIFICATION_PENDING" ||
                    ord.status === "COLLECTED" ||
                    ord.status === "HANDOVER_PENDING";
                  return (
                    <Link
                      key={ord.id}
                      href={`/orders/${ord.id}`}
                      prefetch
                      className="flex items-center justify-between gap-2 py-3 hover:bg-zinc-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          {ord.productTitle}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {ord.orderNumber} • TRADe Verified •{" "}
                          {formatIST(ord.createdAt)}
                        </p>
                        {isBlinking && (
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                            Tap to view Handover OTP &amp; track order →
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-xs font-bold text-zinc-900">
                          {formatINR(ord.price)}
                        </p>
                        <span
                          className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            isBlinking
                              ? "animate-pulse border-rose-600 bg-rose-600 text-white"
                              : oStyle.badgeClass
                          }`}
                        >
                          {isBlinking && (
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                          {oStyle.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-base font-bold text-zinc-900">
              Sell Orders ({sales.length})
            </h2>
            {sales.length === 0 ? (
              <p className="text-xs text-zinc-500">No sales yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {sales.map((ord) => {
                  const oStyle = ORDER_STATUS_STYLES[ord.status];
                  const isBlinking =
                    ord.status === "PICKUP_ASSIGNED" ||
                    ord.status === "PICKUP_VERIFICATION_PENDING" ||
                    ord.status === "COLLECTED" ||
                    ord.status === "HANDOVER_PENDING";
                  const needsPickupOtp =
                    ord.status === "RECEIVED" ||
                    ord.status === "PICKUP_ASSIGNED" ||
                    ord.status === "PICKUP_VERIFICATION_PENDING";
                  return (
                    <Link
                      key={ord.id}
                      href={`/orders/${ord.id}`}
                      prefetch
                      className="flex items-center justify-between gap-2 py-3 hover:bg-zinc-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          {ord.productTitle}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {ord.orderNumber} • TRADe Fulfillment •{" "}
                          {formatIST(ord.createdAt)}
                        </p>
                        {needsPickupOtp && (
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                            Tap to view Pickup OTP for Delivery Partner →
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-xs font-bold text-zinc-900">
                          {formatINR(ord.price)}
                        </p>
                        <span
                          className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            isBlinking
                              ? "animate-pulse border-rose-600 bg-rose-600 text-white"
                              : oStyle.badgeClass
                          }`}
                        >
                          {isBlinking && (
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                          {oStyle.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <section id="my-listings" className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-zinc-900">
              My Listed Mobiles ({listings.length})
            </h2>
            {user.subscriptionActive && (
              <Link
                href="/sell"
                prefetch
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Sell Mobile
              </Link>
            )}
          </div>

          {listings.length === 0 ? (
            <p className="text-xs text-zinc-500">You have no active listings.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {listings.map((item) => {
                const pStyle = PRODUCT_STATUS_STYLES[item.status];
                const activeSale = sales.find(
                  (s) =>
                    s.productId === item.id &&
                    (s.status === "PICKUP_ASSIGNED" ||
                      s.status === "PICKUP_VERIFICATION_PENDING" ||
                      s.status === "COLLECTED" ||
                      s.status === "HANDOVER_PENDING")
                );
                const activeOrderStyle = activeSale
                  ? ORDER_STATUS_STYLES[activeSale.status]
                  : null;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveProductImageUrl(item.images[0]?.url, item.slug)}
                        alt={item.title}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <Link
                          href={`/product/${item.slug}`}
                          prefetch
                          className="text-sm font-semibold text-zinc-900 hover:underline"
                        >
                          {item.title}
                        </Link>
                        {item.status === "PENDING_VERIFICATION" && <p className="mt-1 text-xs text-amber-800">Under review. Your listing will appear after it is approved.</p>}
                        {item.status === "REJECTED" && <p className="mt-1 text-xs text-rose-700">This listing was not approved. Contact your TRADe representative for help.</p>}
                        <p className="text-xs text-zinc-500">
                          {item.brand.name} • {item.ram}/{item.storage} •{" "}
                          <span className="font-semibold text-zinc-800">
                            {formatINR(item.price)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {activeSale && activeOrderStyle ? (
                        <Link
                          href={`/orders/${activeSale.id}`}
                          prefetch
                          className="inline-flex animate-pulse items-center gap-1 rounded-full border border-rose-600 bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          {activeOrderStyle.label}
                        </Link>
                      ) : (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pStyle.badgeClass}`}
                        >
                          {pStyle.label}
                        </span>
                      )}
                      {item.status === "PUBLISHED" &&
                        user.subscriptionActive && (
                          <Link
                            href={`/sell/${item.id}/edit`}
                            prefetch
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Edit
                          </Link>
                        )}
                      {item.status !== "RESERVED" &&
                        item.status !== "SOLD" &&
                        user.subscriptionActive && (
                          <RemoveListingButton productId={item.id} />
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
