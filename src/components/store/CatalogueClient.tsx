"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X, ChevronLeft, ChevronRight, Search, Loader2 } from "lucide-react";
import { ProductCard, ProductCardData } from "./ProductCard";
import { QuickViewModal } from "./QuickViewModal";

interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

interface CatalogueClientProps {
  brands: BrandOption[];
  initialBrandSlug?: string;
  initialQuery?: string;
  initialMaxPrice?: string;
  initialMinPrice?: string;
  initialCondition?: string;
  initialSort?: string;
  initialProducts?: ProductCardData[];
  initialTotal?: number;
  initialTotalPages?: number;
  pageTitle?: string;
  pageSubtitle?: string;
}

const STORAGE_OPTIONS = ["64GB", "128GB", "256GB", "512GB"];
const RAM_OPTIONS = ["4GB", "6GB", "8GB", "12GB"];
const CONDITION_OPTIONS = ["Like New", "Excellent", "Good", "Fair"];
const OS_OPTIONS = ["iOS", "Android"];
const NETWORK_OPTIONS = ["5G", "4G LTE"];
const BATTERY_OPTIONS = [
  { label: "Any Battery Health", value: "" },
  { label: "85% & above", value: "85" },
  { label: "90% & above", value: "90" },
  { label: "95% & above", value: "95" },
];
const WARRANTY_OPTIONS = [
  { label: "Any Warranty", value: "" },
  { label: "6+ Months", value: "6" },
  { label: "9+ Months", value: "9" },
  { label: "12 Months", value: "12" },
];

export function CatalogueClient({
  brands,
  initialBrandSlug = "",
  initialQuery = "",
  initialMaxPrice = "",
  initialMinPrice = "",
  initialCondition = "",
  initialSort = "recommended",
  initialProducts,
  initialTotal,
  initialTotalPages,
  pageTitle = "Certified Pre-Owned Smartphones",
  pageSubtitle = "40-point lab tested phones with transparent condition reports & warranty",
}: CatalogueClientProps) {
  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    initialBrandSlug ? [initialBrandSlug] : []
  );
  const [selectedStorage, setSelectedStorage] = useState<string[]>([]);
  const [selectedRam, setSelectedRam] = useState<string[]>([]);
  const [selectedCondition, setSelectedCondition] = useState<string[]>(
    initialCondition ? [initialCondition] : []
  );
  const [selectedOs, setSelectedOs] = useState<string[]>([]);
  const [selectedNetwork, setSelectedNetwork] = useState<string[]>([]);
  const [minBattery, setMinBattery] = useState<string>("");
  const [minWarranty, setMinWarranty] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState<string>(initialMaxPrice);
  const [colorFilter, setColorFilter] = useState<string>("");
  const [availability, setAvailability] = useState<string>("in_stock");
  const [sort, setSort] = useState<string>(initialSort);
  const [q, setQ] = useState<string>(initialQuery);
  const [page, setPage] = useState<number>(1);

  const [products, setProducts] = useState<ProductCardData[]>(initialProducts ?? []);
  const [total, setTotal] = useState<number>(initialTotal ?? initialProducts?.length ?? 0);
  const [totalPages, setTotalPages] = useState<number>(initialTotalPages ?? 1);
  const [loading, setLoading] = useState<boolean>(!initialProducts);
  const skippedInitialFetchRef = useRef<boolean>(Boolean(initialProducts));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductCardData | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (selectedBrands.length > 0) params.set("brand", selectedBrands.join(","));
      if (selectedStorage.length > 0) params.set("storage", selectedStorage.join(","));
      if (selectedRam.length > 0) params.set("ram", selectedRam.join(","));
      if (selectedCondition.length > 0) params.set("condition", selectedCondition.join(","));
      if (selectedOs.length > 0) params.set("os", selectedOs.join(","));
      if (selectedNetwork.length > 0) params.set("network", selectedNetwork.join(","));
      if (minBattery) params.set("minBattery", minBattery);
      if (minWarranty) params.set("warranty", minWarranty);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (colorFilter.trim()) params.set("color", colorFilter.trim());
      params.set("availability", availability);
      params.set("sort", sort);
      params.set("page", String(page));
      params.set("limit", "12");

      const res = await fetch(`/api/products?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products ?? []);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [
    q,
    selectedBrands,
    selectedStorage,
    selectedRam,
    selectedCondition,
    selectedOs,
    selectedNetwork,
    minBattery,
    minWarranty,
    minPrice,
    maxPrice,
    colorFilter,
    availability,
    sort,
    page,
  ]);

  useEffect(() => {
    if (skippedInitialFetchRef.current) {
      skippedInitialFetchRef.current = false;
      return;
    }
    const t = setTimeout(() => {
      void fetchProducts();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchProducts]);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setPage(1);
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const resetFilters = () => {
    setSelectedBrands(initialBrandSlug ? [initialBrandSlug] : []);
    setSelectedStorage([]);
    setSelectedRam([]);
    setSelectedCondition([]);
    setSelectedOs([]);
    setSelectedNetwork([]);
    setMinBattery("");
    setMinWarranty("");
    setMinPrice("");
    setMaxPrice("");
    setColorFilter("");
    setAvailability("in_stock");
    setQ("");
    setPage(1);
  };

  const FiltersPanel = (
    <div className="space-y-5 text-sm min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-zinc-950 uppercase tracking-wider">Filters</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-emerald-700 hover:underline shrink-0"
        >
          Reset all
        </button>
      </div>

      {/* Price Range */}
      <div className="border-t border-zinc-200 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">
          Price Range (₹)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => {
              setPage(1);
              setMinPrice(e.target.value);
            }}
            className="min-w-0 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="number"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => {
              setPage(1);
              setMaxPrice(e.target.value);
            }}
            className="min-w-0 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[5000, 10000, 15000, 20000, 50000].map((cap) => (
            <button
              key={cap}
              type="button"
              onClick={() => {
                setPage(1);
                setMinPrice("");
                setMaxPrice(String(cap));
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                maxPrice === String(cap) && !minPrice
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
              }`}
            >
              ≤ ₹{(cap / 1000).toFixed(0)}k
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div className="border-t border-zinc-200 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">
          Brand
        </h3>
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {brands.map((b) => (
            <label key={b.id} className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedBrands.includes(b.slug)}
                onChange={() => toggleItem(selectedBrands, b.slug, setSelectedBrands)}
                className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span className="text-zinc-700">{b.name}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Condition Grade */}
      <div className="border-t border-zinc-200 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">
          Condition Grade
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {CONDITION_OPTIONS.map((cond) => (
            <button
              key={cond}
              type="button"
              onClick={() => toggleItem(selectedCondition, cond, setSelectedCondition)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                selectedCondition.includes(cond)
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {cond}
            </button>
          ))}
        </div>
      </div>

      {/* Storage & RAM */}
      <div className="border-t border-zinc-200 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">
          Storage
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {STORAGE_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => toggleItem(selectedStorage, st, setSelectedStorage)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                selectedStorage.includes(st)
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-zinc-200 pt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">
          RAM
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {RAM_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => toggleItem(selectedRam, r, setSelectedRam)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                selectedRam.includes(r)
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Battery Health & Warranty */}
      <div className="border-t border-zinc-200 pt-4 space-y-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
            Battery Health
          </label>
          <select
            value={minBattery}
            onChange={(e) => {
              setPage(1);
              setMinBattery(e.target.value);
            }}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs"
          >
            {BATTERY_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
            Warranty Duration
          </label>
          <select
            value={minWarranty}
            onChange={(e) => {
              setPage(1);
              setMinWarranty(e.target.value);
            }}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs"
          >
            {WARRANTY_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* OS & 5G */}
      <div className="border-t border-zinc-200 pt-4 grid grid-cols-2 gap-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">OS</h3>
          <div className="space-y-1.5">
            {OS_OPTIONS.map((os) => (
              <label key={os} className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={selectedOs.includes(os)}
                  onChange={() => toggleItem(selectedOs, os, setSelectedOs)}
                />
                <span>{os}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">Network</h3>
          <div className="space-y-1.5">
            {NETWORK_OPTIONS.map((net) => (
              <label key={net} className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={selectedNetwork.includes(net)}
                  onChange={() => toggleItem(selectedNetwork, net, setSelectedNetwork)}
                />
                <span>{net}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Colour & Availability */}
      <div className="border-t border-zinc-200 pt-4 space-y-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
            Colour
          </label>
          <input
            type="text"
            placeholder="e.g. Midnight, Emerald"
            value={colorFilter}
            onChange={(e) => {
              setPage(1);
              setColorFilter(e.target.value);
            }}
            className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
          />
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={availability === "in_stock"}
            onChange={(e) => {
              setPage(1);
              setAvailability(e.target.checked ? "in_stock" : "all");
            }}
          />
          <span>In-stock devices only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">{pageSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 min-w-[180px] sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
              placeholder="Filter by model..."
              className="w-full sm:w-48 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>

          <select
            aria-label="Sort smartphones"
            value={sort}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
            <option value="best_selling">Best Selling</option>
            <option value="rating">Highest Rated</option>
            <option value="discount">Biggest Discounts</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8">
        {/* Desktop & Tablet Landscape Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 min-w-0">
          <div className="sticky top-24 rounded-2xl border border-zinc-200 bg-white p-4 xl:p-5 overflow-hidden">
            {FiltersPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-8 xl:col-span-9 min-w-0">
          <div className="mb-4 flex items-center justify-between text-xs text-zinc-500">
            <span>
              Showing <strong className="text-zinc-900">{products.length}</strong> of{" "}
              <strong className="text-zinc-900">{total}</strong> verified devices
            </span>
            {loading && (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Updating...
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 rounded-2xl border border-zinc-200 bg-white animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 sm:p-12 text-center">
              <p className="text-base font-bold text-zinc-900">No phones match those filters</p>
              <p className="mt-1 text-sm text-zinc-500">
                Try clearing a few filters or widening your price budget.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-full bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={(p) => setQuickViewProduct(p)}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span className="px-3 text-xs font-medium text-zinc-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/50"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto w-[min(88vw,340px)] max-w-full bg-white h-full overflow-y-auto overflow-x-hidden p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-200">
              <span className="text-sm font-bold text-zinc-950">Filter Devices</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1 text-zinc-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FiltersPanel}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full rounded-xl bg-zinc-950 py-2.5 text-sm font-semibold text-white"
            >
              Show {total} Results
            </button>
          </div>
        </div>
      )}

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </div>
  );
}
