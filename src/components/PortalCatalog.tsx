import Link from "next/link";
import type {
  DynamicBrandOption,
  DynamicPriceBucket,
} from "@/lib/catalog";
import type { ProductCardItem } from "./ProductCard";
import { ProductGrid } from "./ProductCard";

interface PortalCatalogProps {
  basePath: "/" | "/mobiles" | "/display";
  cardBasePath?: string;
  heading: string;
  subheading: string;
  products: ProductCardItem[];
  total: number;
  totalInStock: number;
  page: number;
  totalPages: number;
  priceBuckets: DynamicPriceBucket[];
  brands: DynamicBrandOption[];
  filters: {
    brandSlug: string;
    minPrice: string;
    maxPrice: string;
    sort: string;
  };
}

export function PortalCatalog({
  basePath,
  cardBasePath = "/product",
  heading,
  subheading,
  products,
  total,
  totalInStock,
  page,
  totalPages,
  priceBuckets,
  brands,
  filters,
}: PortalCatalogProps) {
  function buildHref(overrides: {
    brand?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const nextBrand = overrides.brand !== undefined ? overrides.brand : filters.brandSlug;
    const nextMin = overrides.minPrice !== undefined ? overrides.minPrice : filters.minPrice;
    const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : filters.maxPrice;
    const nextSort = overrides.sort !== undefined ? overrides.sort : filters.sort;

    if (nextBrand) params.set("brand", nextBrand);
    if (nextMin) params.set("minPrice", nextMin);
    if (nextMax) params.set("maxPrice", nextMax);
    if (nextSort && nextSort !== "newest") params.set("sort", nextSort);
    if (overrides.page && overrides.page > 1) params.set("page", String(overrides.page));

    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function isBucketActive(bucket: DynamicPriceBucket): boolean {
    const minStr = bucket.minPrice !== undefined ? String(bucket.minPrice) : "";
    const maxStr = bucket.maxPrice !== undefined ? String(bucket.maxPrice) : "";
    return filters.minPrice === minStr && filters.maxPrice === maxStr;
  }

  const hasPriceFilter = Boolean(filters.minPrice || filters.maxPrice);
  const hasAnyFilter = Boolean(filters.brandSlug || hasPriceFilter || filters.sort !== "newest");
  const activeBrandObj = brands.find((b) => b.slug === filters.brandSlug);

  const sortOptions = [
    { value: "newest", label: "Newest" },
    { value: "price_asc", label: "Price: Low to High" },
    { value: "price_desc", label: "Price: High to Low" },
  ];

  const filterSidebarContent = (
    <div className="space-y-5">
      {/* 1. Price Range Side Tabs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-900">Price range</h2>
          {hasPriceFilter && (
            <Link
              href={buildHref({ minPrice: "", maxPrice: "", page: 1 })}
              prefetch
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Reset
            </Link>
          )}
        </div>

        <div className="space-y-1">
          <Link
            href={buildHref({ minPrice: "", maxPrice: "", page: 1 })}
            prefetch
            className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
              !hasPriceFilter
                ? "bg-emerald-600 text-white"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            <span>All prices</span>
            <span
              className={`tabular-nums text-[11px] ${
                !hasPriceFilter ? "text-emerald-100" : "text-zinc-400"
              }`}
            >
              {totalInStock}
            </span>
          </Link>

          {priceBuckets.map((bucket) => {
            const active = isBucketActive(bucket);
            const minStr = bucket.minPrice !== undefined ? String(bucket.minPrice) : "";
            const maxStr = bucket.maxPrice !== undefined ? String(bucket.maxPrice) : "";
            return (
              <Link
                key={bucket.id}
                href={buildHref({ minPrice: minStr, maxPrice: maxStr, page: 1 })}
                prefetch
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <span>{bucket.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? "text-emerald-100" : "text-zinc-400"
                  }`}
                >
                  {bucket.count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 2. Brand Filters underneath Price Range */}
      <div className="space-y-2 border-t border-zinc-100 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-900">Brands</h2>
          {filters.brandSlug && (
            <Link
              href={buildHref({ brand: "", page: 1 })}
              prefetch
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Reset
            </Link>
          )}
        </div>

        <div className="space-y-1">
          <Link
            href={buildHref({ brand: "", page: 1 })}
            prefetch
            className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
              !filters.brandSlug
                ? "bg-emerald-600 text-white"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            <span>All brands</span>
            <span
              className={`tabular-nums text-[11px] ${
                !filters.brandSlug ? "text-emerald-100" : "text-zinc-400"
              }`}
            >
              {totalInStock}
            </span>
          </Link>

          {brands.map((brand) => {
            const active = filters.brandSlug === brand.slug;
            return (
              <Link
                key={brand.id}
                href={buildHref({ brand: brand.slug, page: 1 })}
                prefetch
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <span>{brand.name}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? "text-emerald-100" : "text-zinc-400"
                  }`}
                >
                  {brand.count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 3. Custom Price & Sort (Third filter) */}
      <div className="space-y-3 border-t border-zinc-100 pt-4">
        <h2 className="text-xs font-semibold text-zinc-900">Custom price &amp; sort</h2>

        <form method="GET" action={basePath} className="grid grid-cols-2 gap-2">
          {filters.brandSlug && (
            <input type="hidden" name="brand" value={filters.brandSlug} />
          )}
          {filters.sort !== "newest" && (
            <input type="hidden" name="sort" value={filters.sort} />
          )}
          <input
            type="number"
            name="minPrice"
            min={0}
            defaultValue={filters.minPrice}
            placeholder="Min ₹"
            aria-label="Minimum price"
            className="input !px-2.5 !py-1.5 text-xs tabular-nums"
          />
          <input
            type="number"
            name="maxPrice"
            min={0}
            defaultValue={filters.maxPrice}
            placeholder="Max ₹"
            aria-label="Maximum price"
            className="input !px-2.5 !py-1.5 text-xs tabular-nums"
          />
          <button
            type="submit"
            className="col-span-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            Apply price
          </button>
        </form>

        <div className="space-y-1 pt-1">
          {sortOptions.map((opt) => {
            const active = filters.sort === opt.value;
            return (
              <Link
                key={opt.value}
                href={buildHref({ sort: opt.value, page: 1 })}
                prefetch
                className={`block rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Minimal Portal Welcome Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {heading}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">{subheading}</p>
        </div>

        <span className="tabular-nums text-xs font-medium text-zinc-500">
          {total} {total === 1 ? "phone" : "phones"} available
        </span>
      </div>

      {/* Mobile Filters (< 768px): 1. Price -> 2. Brands -> 3. Custom Price & Sort */}
      <div className="space-y-2.5 md:hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Link
            href={buildHref({ minPrice: "", maxPrice: "", page: 1 })}
            prefetch
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              !hasPriceFilter
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-zinc-200 bg-white text-zinc-700"
            }`}
          >
            All prices
          </Link>
          {priceBuckets.map((bucket) => {
            const active = isBucketActive(bucket);
            const minStr = bucket.minPrice !== undefined ? String(bucket.minPrice) : "";
            const maxStr = bucket.maxPrice !== undefined ? String(bucket.maxPrice) : "";
            return (
              <Link
                key={bucket.id}
                href={buildHref({ minPrice: minStr, maxPrice: maxStr, page: 1 })}
                prefetch
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-zinc-200 bg-white text-zinc-700"
                }`}
              >
                {bucket.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Link
            href={buildHref({ brand: "", page: 1 })}
            prefetch
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              !filters.brandSlug
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white text-zinc-700"
            }`}
          >
            All brands
          </Link>
          {brands.map((brand) => {
            const active = filters.brandSlug === brand.slug;
            return (
              <Link
                key={brand.id}
                href={buildHref({ brand: brand.slug, page: 1 })}
                prefetch
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700"
                }`}
              >
                {brand.name}
              </Link>
            );
          })}
        </div>

        <details className="rounded-2xl border border-zinc-200 bg-white p-3.5">
          <summary className="cursor-pointer text-xs font-semibold text-zinc-800">
            Custom price &amp; sort
          </summary>
          <div className="mt-3 space-y-3">
            <form method="GET" action={basePath} className="grid grid-cols-2 gap-2">
              {filters.brandSlug && (
                <input type="hidden" name="brand" value={filters.brandSlug} />
              )}
              {filters.sort !== "newest" && (
                <input type="hidden" name="sort" value={filters.sort} />
              )}
              <input
                type="number"
                name="minPrice"
                min={0}
                defaultValue={filters.minPrice}
                placeholder="Min ₹"
                className="input !py-1.5 text-xs tabular-nums"
              />
              <input
                type="number"
                name="maxPrice"
                min={0}
                defaultValue={filters.maxPrice}
                placeholder="Max ₹"
                className="input !py-1.5 text-xs tabular-nums"
              />
              <button
                type="submit"
                className="col-span-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Apply price
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 border-t border-zinc-100 pt-2.5">
              {sortOptions.map((opt) => {
                const active = filters.sort === opt.value;
                return (
                  <Link
                    key={opt.value}
                    href={buildHref({ sort: opt.value, page: 1 })}
                    prefetch
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-600"
                    }`}
                  >
                    {opt.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </details>
      </div>

      {/* Tablet & Desktop Split: Left Side Tabs (1. Price, 2. Brand, 3. Custom Price & Sort) -> Right Phone Grid */}
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
        <aside className="hidden rounded-2xl border border-zinc-200 bg-white p-4 md:sticky md:top-20 md:col-span-4 md:block lg:col-span-3">
          {filterSidebarContent}
        </aside>

        <section className="space-y-4 md:col-span-8 lg:col-span-9">
          {hasAnyFilter && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-zinc-600">
                <span>Filtered by:</span>
                {activeBrandObj && (
                  <span className="rounded-lg bg-zinc-100 px-2 py-0.5 font-medium text-zinc-900">
                    {activeBrandObj.name}
                  </span>
                )}
                {hasPriceFilter && (
                  <span className="tabular-nums rounded-lg bg-zinc-100 px-2 py-0.5 font-medium text-zinc-900">
                    {filters.minPrice ? `₹${Number(filters.minPrice).toLocaleString("en-IN")}` : "₹0"}
                    {" – "}
                    {filters.maxPrice
                      ? `₹${Number(filters.maxPrice).toLocaleString("en-IN")}`
                      : "Any"}
                  </span>
                )}
                {filters.sort !== "newest" && (
                  <span className="rounded-lg bg-zinc-100 px-2 py-0.5 font-medium text-zinc-900">
                    {sortOptions.find((o) => o.value === filters.sort)?.label}
                  </span>
                )}
              </div>
              <Link
                href={basePath}
                prefetch
                className="font-medium text-emerald-700 hover:underline"
              >
                Clear all
              </Link>
            </div>
          )}

          <ProductGrid
            products={products}
            emptyMessage="No smartphones match the selected price range and brand."
            cardBasePath={cardBasePath}
          />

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
              <span className="tabular-nums px-3 text-xs font-medium text-zinc-600">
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
        </section>
      </div>
    </main>
  );
}
