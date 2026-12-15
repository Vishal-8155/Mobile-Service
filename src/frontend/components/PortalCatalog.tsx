import Link from "next/link";
import type {
  DynamicBrandOption,
  DynamicPriceBucket,
} from "@/backend/lib/catalog";
import { BrandLabel } from "./BrandLogo";
import type { ProductCardItem } from "./ProductCard";
import { ProductGrid } from "./ProductCard";
import { MobileFilterDropdowns } from "./MobileFilterDropdowns";

interface PortalCatalogProps {
  basePath: "/" | "/mobiles" | "/display";
  cardBasePath?: string;
  hidePrice?: boolean;
  heading: string;
  subheading: string;
  products: ProductCardItem[];
  total: number;
  totalInStock: number;
  page: number;
  totalPages: number;
  priceBuckets: DynamicPriceBucket[];
  brands: DynamicBrandOption[];
  storageOptions?: string[];
  ramOptions?: string[];
  filters: {
    q?: string;
    brandSlug: string;
    minPrice: string;
    maxPrice: string;
    network?: string;
    storage?: string;
    ram?: string;
    sort: string;
  };
}

export function PortalCatalog({
  basePath,
  cardBasePath = "/product",
  hidePrice = false,
  heading,
  subheading,
  products,
  totalInStock,
  page,
  totalPages,
  priceBuckets,
  brands,
  storageOptions = [],
  ramOptions = [],
  filters,
}: PortalCatalogProps) {
  function buildHref(overrides: {
    brand?: string;
    minPrice?: string;
    maxPrice?: string;
    network?: string;
    storage?: string;
    ram?: string;
    sort?: string;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const nextBrand = overrides.brand !== undefined ? overrides.brand : filters.brandSlug;
    const nextMin = overrides.minPrice !== undefined ? overrides.minPrice : filters.minPrice;
    const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : filters.maxPrice;
    const nextNet = overrides.network !== undefined ? overrides.network : (filters.network || "");
    const nextStorage = overrides.storage !== undefined ? overrides.storage : (filters.storage || "");
    const nextRam = overrides.ram !== undefined ? overrides.ram : (filters.ram || "");
    const nextSort = overrides.sort !== undefined ? overrides.sort : filters.sort;

    if (filters.q) params.set("q", filters.q);
    if (nextBrand) params.set("brand", nextBrand);
    if (!hidePrice && nextMin) params.set("minPrice", nextMin);
    if (!hidePrice && nextMax) params.set("maxPrice", nextMax);
    if (nextNet) params.set("network", nextNet);
    if (nextStorage) params.set("storage", nextStorage);
    if (nextRam) params.set("ram", nextRam);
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

  const hasPriceFilter = !hidePrice && Boolean(filters.minPrice || filters.maxPrice);
  const hasAnyFilter = Boolean(
    filters.q ||
      filters.brandSlug ||
      hasPriceFilter ||
      filters.network ||
      filters.storage ||
      filters.ram ||
      filters.sort !== "newest"
  );
  const activeBrandObj = brands.find((b) => b.slug === filters.brandSlug);

  const sortOptions = hidePrice
    ? [{ value: "newest", label: "Newest" }]
    : [
        { value: "newest", label: "Newest" },
        { value: "price_asc", label: "Price: Low to High" },
        { value: "price_desc", label: "Price: High to Low" },
      ];

  const filterSidebarContent = (
    <div className="space-y-5">
      {/* 1. Price Range Side Tabs (hidden on Customer View) + Network/Storage */}
      {!hidePrice && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-900">Price range</h2>
          {hasPriceFilter && (
            <Link
              href={buildHref({ minPrice: "", maxPrice: "", page: 1 })}
              prefetch={false}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Reset
            </Link>
          )}
        </div>

        <div className="space-y-1">
          <Link
            href={buildHref({ minPrice: "", maxPrice: "", page: 1 })}
            prefetch={false}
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
                prefetch={false}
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
      )}

      {/* Network (3G / 4G / 5G) & Storage Filters */}
      <div className={`space-y-2 ${!hidePrice ? "border-t border-zinc-100 pt-4" : ""}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-900">Network (3G / 4G / 5G)</h2>
          {filters.network && (
            <Link
              href={buildHref({ network: "", page: 1 })}
              prefetch={false}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Reset
            </Link>
          )}
        </div>
        <div className="flex gap-1.5">
          {["", "5G", "4G", "3G"].map((net) => {
            const active = (filters.network || "") === net;
            return (
              <Link
                key={net || "all"}
                href={buildHref({ network: net, page: 1 })}
                prefetch={false}
                className={`flex-1 rounded-xl px-2.5 py-1.5 text-center text-xs font-semibold transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {net || "All"}
              </Link>
            );
          })}
        </div>
      </div>

      {storageOptions.length > 0 && (
        <div className="space-y-2 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-900">Storage</h2>
            {filters.storage && (
              <Link
                href={buildHref({ storage: "", page: 1 })}
                prefetch={false}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Reset
              </Link>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {storageOptions.map((st) => {
              const active = filters.storage === st;
              return (
                <Link
                  key={st}
                  href={buildHref({ storage: active ? "" : st, page: 1 })}
                  prefetch={false}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  {st}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {ramOptions.length > 0 && (
        <div className="space-y-2 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-900">RAM</h2>
            {filters.ram && (
              <Link
                href={buildHref({ ram: "", page: 1 })}
                prefetch={false}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Reset
              </Link>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ramOptions.map((rm) => {
              const active = filters.ram === rm;
              return (
                <Link
                  key={rm}
                  href={buildHref({ ram: active ? "" : rm, page: 1 })}
                  prefetch={false}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  {rm}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Brand Filters underneath Price Range */}
      <div className="space-y-2 border-t border-zinc-100 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-900">Brands</h2>
          {filters.brandSlug && (
            <Link
              href={buildHref({ brand: "", page: 1 })}
              prefetch={false}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Reset
            </Link>
          )}
        </div>

        <div className="space-y-1">
          <Link
            href={buildHref({ brand: "", page: 1 })}
            prefetch={false}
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
                prefetch={false}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <BrandLabel slug={brand.slug} name={brand.name} />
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

      {/* 3. Custom Price & Sort (Third filter, hidden on Customer View) */}
      {!hidePrice && (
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
                prefetch={false}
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
      )}
    </div>
  );

  return (
    <main
      className={`mx-auto max-w-7xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6 ${
        !hidePrice ? "pb-20 md:pb-6" : "pb-10"
      }`}
    >
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A2E23] sm:text-3xl">
          {heading}
        </h1>
        <p className="mt-0.5 max-w-xl text-xs leading-5 text-zinc-600 sm:text-sm sm:leading-6">
          {subheading}
        </p>
      </div>

      {/* Mobile Filters (< 768px): 3 Dropdowns in 1 row + Custom Price & Sort */}
      <div className="space-y-2.5 md:hidden">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-500">Refine results</p>
          <span className="text-[11px] text-zinc-400">Tap a filter to browse</span>
        </div>
        <MobileFilterDropdowns
          basePath={basePath}
          hidePrice={hidePrice}
          priceBuckets={priceBuckets}
          storageOptions={storageOptions}
          ramOptions={ramOptions}
          brands={brands}
          filters={{
            q: filters.q,
            brandSlug: filters.brandSlug,
            minPrice: filters.minPrice,
            maxPrice: filters.maxPrice,
            network: filters.network || "",
            storage: filters.storage || "",
            ram: filters.ram || "",
            sort: filters.sort,
          }}
        />

        {!hidePrice && (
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
                    prefetch={false}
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
        )}
      </div>

      {/* Tablet & Desktop Split: Left Side Tabs (1. Price, 2. Brand, 3. Custom Price & Sort) -> Right Phone Grid */}
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
        <aside className="hidden rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm md:sticky md:top-20 md:col-span-4 md:block lg:col-span-3">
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
                prefetch={false}
                className="font-medium text-emerald-700 hover:underline"
              >
                Clear all
              </Link>
            </div>
          )}

          <ProductGrid
            products={products}
            emptyMessage="No smartphones match the selected filters."
            cardBasePath={cardBasePath}
            hidePrice={hidePrice}
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              {page > 1 && (
                <Link
                  href={buildHref({ page: page - 1 })}
                  prefetch={false}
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
                  prefetch={false}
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
