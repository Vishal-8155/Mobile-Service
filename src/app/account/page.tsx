import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, MapPin, PlusCircle, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requirePageUser } from "@/lib/auth";
import { formatINR } from "@/lib/format";
import { resolveProductImageUrl } from "@/lib/phone-images";
import { formatDateIST, formatIST } from "@/lib/time";
import { AppHeader } from "@/components/AppHeader";
import { RemoveListingButton } from "@/components/RemoveListingButton";
import { SubscriptionCountdown } from "@/components/SubscriptionCountdown";
import {
  ORDER_STATUS_STYLES,
  PRODUCT_STATUS_STYLES,
  SUBSCRIPTION_STATUS_STYLES,
} from "@/components/status";

export const metadata: Metadata = {
  title: "Shop Owner Profile",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const showExpiredBanner =
    sp.expired === "1" ||
    (!isAdminRole(user.accountType) && !user.subscriptionActive);

  const [listings, purchases, sales] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: user.id, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      include: {
        brand: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
    }),
    prisma.order.findMany({
      where: { buyerId: user.id },
      orderBy: { createdAt: "desc" },
      include: { seller: { select: { shopName: true } } },
    }),
    prisma.order.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      include: { buyer: { select: { shopName: true } } },
    }),
  ]);

  const subStyle = user.subscription
    ? SUBSCRIPTION_STATUS_STYLES[user.subscription.effectiveStatus]
    : null;

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {showExpiredBanner && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">Subscription Expired or Inactive</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Your 30-day shop subscription is not active. Please contact TRADe admin to renew (₹1,999 / 30 days) and regain access to buying and selling.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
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
              <p className="mt-3 flex items-start gap-1.5 text-xs text-zinc-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                {user.address}
              </p>
            )}
            {user.gstNumber && (
              <p className="mt-1.5 text-xs text-zinc-500">
                GST: <span className="font-mono font-medium text-zinc-800">{user.gstNumber}</span>
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                Subscription Countdown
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
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Plan: {formatINR(user.subscription.amount)} / 30 days</span>
                  <span>Expires: {formatDateIST(user.subscription.expiryDate)} IST</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-500">No subscription record.</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-base font-bold text-zinc-900">
              Buy Orders ({purchases.length})
            </h2>
            {purchases.length === 0 ? (
              <p className="text-xs text-zinc-500">No purchases yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {purchases.map((ord) => {
                  const oStyle = ORDER_STATUS_STYLES[ord.status];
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
                          {ord.orderNumber} • From {ord.seller.shopName} •{" "}
                          {formatIST(ord.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-xs font-bold text-zinc-900">
                          {formatINR(ord.price)}
                        </p>
                        <span
                          className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${oStyle.badgeClass}`}
                        >
                          {oStyle.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 text-base font-bold text-zinc-900">
              Sell Orders ({sales.length})
            </h2>
            {sales.length === 0 ? (
              <p className="text-xs text-zinc-500">No sales yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {sales.map((ord) => {
                  const oStyle = ORDER_STATUS_STYLES[ord.status];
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
                          {ord.orderNumber} • Buyer {ord.buyer.shopName} •{" "}
                          {formatIST(ord.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-xs font-bold text-zinc-900">
                          {formatINR(ord.price)}
                        </p>
                        <span
                          className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${oStyle.badgeClass}`}
                        >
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

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900">
              My Listed Mobiles ({listings.length})
            </h2>
            {user.subscriptionActive && (
              <Link
                href="/sell"
                prefetch
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Sell Mobile (up to 10 photos)
              </Link>
            )}
          </div>

          {listings.length === 0 ? (
            <p className="text-xs text-zinc-500">You have no active listings.</p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {listings.map((item) => {
                const pStyle = PRODUCT_STATUS_STYLES[item.status];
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
                        <p className="text-xs text-zinc-500">
                          {item.brand.name} • {item.ram}/{item.storage} •{" "}
                          <span className="font-semibold text-zinc-800">
                            {formatINR(item.price)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pStyle.badgeClass}`}
                      >
                        {pStyle.label}
                      </span>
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
