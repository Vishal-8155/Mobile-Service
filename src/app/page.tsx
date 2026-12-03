import type { Metadata } from "next";
import Link from "next/link";
import { PlusCircle, ShoppingBag, ShieldCheck, Smartphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requireActivePageUser } from "@/lib/auth";
import { formatDateIST } from "@/lib/time";
import { AppHeader } from "@/components/AppHeader";
import { ProductGrid } from "@/components/ProductCard";
import { SUBSCRIPTION_STATUS_STYLES } from "@/components/status";

export const metadata: Metadata = {
  title: "Marketplace",
};

const PRICE_BOXES = Array.from({ length: 11 }, (_, i) => {
  const base = 5000 + i * 1000;
  const max = base + 999;
  return {
    base,
    max,
    label: `₹${base.toLocaleString("en-IN")}`,
    sublabel: `Under ₹${max.toLocaleString("en-IN")}`,
    href: `/mobiles?maxPrice=${max}`,
  };
});

function getPortalGreeting(name: string, shopName: string): string {
  const trimmed = name.trim();
  if (!trimmed) return shopName;
  const parts = trimmed.split(/\s+/);
  const last = parts[parts.length - 1];
  return /ji$/i.test(last) ? last : `${last} ji`;
}

export default async function HomePage() {
  const user = await requireActivePageUser();
  const portalGreeting = getPortalGreeting(user.name, user.shopName);

  const [brands, products] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        brand: { select: { name: true, slug: true } },
        seller: { select: { shopName: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
    }),
  ]);

  const subStyle = user.subscription
    ? SUBSCRIPTION_STATUS_STYLES[user.subscription.effectiveStatus]
    : null;

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6 lg:col-span-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified COD Marketplace
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
                Welcome, {portalGreeting}
              </h1>
              <p className="mt-1 text-sm font-semibold text-emerald-700 sm:text-base">
                Your Phone Portal
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Buy &amp; sell inspected smartphones with Cash on Delivery and 6-digit OTP verification.
              </p>

              <div className="mt-5">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Shop by Price Range
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {PRICE_BOXES.map((box) => (
                    <Link
                      key={box.base}
                      href={box.href}
                      prefetch
                      className="group rounded-2xl border border-zinc-200 bg-zinc-50 px-2.5 py-2.5 text-center transition hover:border-emerald-500 hover:bg-emerald-50 sm:px-3"
                    >
                      <p className="tabular-nums text-sm font-bold text-zinc-900 group-hover:text-emerald-700">
                        {box.label}
                      </p>
                      <p className="truncate text-[10px] text-zinc-500 group-hover:text-emerald-600">
                        {box.sublabel}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/mobiles"
                prefetch
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
              >
                <ShoppingBag className="h-4 w-4" />
                Browse All Mobiles
              </Link>
              <Link
                href="/sell"
                prefetch
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 sm:w-auto"
              >
                <PlusCircle className="h-4 w-4 text-emerald-600" />
                Sell a Smartphone
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Subscription
                </span>
                {isAdminRole(user.accountType) ? (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Admin Access
                  </span>
                ) : (
                  subStyle && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${subStyle.badgeClass}`}
                    >
                      {subStyle.label}
                    </span>
                  )
                )}
              </div>

              {isAdminRole(user.accountType) ? (
                <p className="mt-3 text-sm text-zinc-600">
                  Signed in with administrative privileges. Full marketplace access enabled.
                </p>
              ) : user.subscription ? (
                <div className="mt-3 space-y-1">
                  <p className="text-xl font-bold text-zinc-900">₹1,999 / 30 days</p>
                  <p className="text-xs text-zinc-500">
                    Valid until {formatDateIST(user.subscription.expiryDate)} IST
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Includes both Buying &amp; Selling
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-zinc-600">No active subscription.</p>
              )}
            </div>

            <Link
              href="/account"
              prefetch
              className="mt-5 inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              Open Shop Profile &amp; Countdown →
            </Link>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900">Mobile Brands</h2>
            <Link
              href="/mobiles"
              prefetch
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View all brands →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
            {brands.map((brand) => (
              <Link
                key={brand.id}
                href={`/mobiles?brand=${brand.slug}`}
                prefetch
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 bg-white px-3 py-3 text-center transition hover:border-emerald-500 hover:bg-emerald-50"
              >
                <Smartphone className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-semibold text-zinc-800">{brand.name}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">Latest Listings</h2>
            <Link
              href="/mobiles"
              prefetch
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View all →
            </Link>
          </div>
          <ProductGrid products={products} />
        </section>
      </main>
    </div>
  );
}
