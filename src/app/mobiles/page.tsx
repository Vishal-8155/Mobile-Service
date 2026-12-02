import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireActivePageUser } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { ProductFilters } from "@/components/ProductFilters";
import { ProductGrid } from "@/components/ProductCard";

export const metadata: Metadata = {
  title: "Buy Mobiles",
};

const PAGE_SIZE = 12;

const QUICK_PRICES = Array.from({ length: 11 }, (_, i) => {
  const base = 5000 + i * 1000;
  const max = base + 999;
  return { base, max };
});

export default async function MobilesPage({
  searchParams,
}: {
  searchParams: Promise<{
    brand?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const user = await requireActivePageUser();
  const sp = await searchParams;

  const brandSlug = sp.brand?.trim() || "";
  const minPriceNum = sp.minPrice ? Number(sp.minPrice) : undefined;
  const maxPriceNum = sp.maxPrice ? Number(sp.maxPrice) : undefined;
  const sort = sp.sort || "newest";
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.ProductWhereInput = {
    status: "PUBLISHED",
    ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    ...(Number.isFinite(minPriceNum) || Number.isFinite(maxPriceNum)
      ? {
          price: {
            ...(Number.isFinite(minPriceNum) ? { gte: minPriceNum } : {}),
            ...(Number.isFinite(maxPriceNum) ? { lte: maxPriceNum } : {}),
          },
        }
      : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price_asc"
      ? { price: "asc" }
      : sort === "price_desc"
        ? { price: "desc" }
        : { createdAt: "desc" };

  const [brands, total, products] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        brand: { select: { name: true, slug: true } },
        seller: { select: { shopName: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function buildHref(overrides: { maxPrice?: string; brand?: string; page?: number }) {
    const params = new URLSearchParams();
    const nextBrand = overrides.brand !== undefined ? overrides.brand : brandSlug;
    const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : sp.maxPrice;
    if (nextBrand) params.set("brand", nextBrand);
    if (sp.minPrice && overrides.maxPrice === undefined) params.set("minPrice", sp.minPrice);
    if (nextMax) params.set("maxPrice", nextMax);
    if (sort !== "newest") params.set("sort", sort);
    if (overrides.page) params.set("page", String(overrides.page));
    const qs = params.toString();
    return qs ? `/mobiles?${qs}` : "/mobiles";
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">
              {maxPriceNum
                ? `Smartphones Under ₹${maxPriceNum.toLocaleString("en-IN")}`
                : "Available Smartphones"}
            </h1>
            <p className="text-xs text-zinc-500">
              {total} listing{total === 1 ? "" : "s"} available for COD
            </p>
          </div>
          <Link
            href="/sell"
            prefetch
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            + Sell a Phone
          </Link>
        </div>

        <ProductFilters
          brands={brands}
          initialBrand={brandSlug}
          initialMinPrice={sp.minPrice || ""}
          initialMaxPrice={sp.maxPrice || ""}
          initialSort={sort}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Quick Price Filters
              </h2>
              <div className="flex flex-wrap gap-1.5 lg:flex-col">
                <Link
                  href={buildHref({ maxPrice: "" })}
                  prefetch
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    !sp.maxPrice
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  All Prices
                </Link>
                {QUICK_PRICES.map((p) => {
                  const active = sp.maxPrice === String(p.max);
                  return (
                    <Link
                      key={p.base}
                      href={buildHref({ maxPrice: String(p.max) })}
                      prefetch
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-emerald-600 text-white"
                          : "bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                      }`}
                    >
                      Under ₹{p.max.toLocaleString("en-IN")}
                    </Link>
                  );
                })}
              </div>
            </div>
          </aside>

          <div className="space-y-6 lg:col-span-9">
            <ProductGrid products={products} />

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                {page > 1 && (
                  <Link
                    href={buildHref({ page: page - 1 })}
                    prefetch
                    className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Previous
                  </Link>
                )}
                <span className="px-3 text-xs font-medium text-zinc-600">
                  Page {page} of {totalPages}
                </span>
                {page < totalPages && (
                  <Link
                    href={buildHref({ page: page + 1 })}
                    prefetch
                    className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Next
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
