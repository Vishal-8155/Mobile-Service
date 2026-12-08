"use client";

import { useRouter } from "next/navigation";

interface PriceBucket {
  id: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}

interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

export function MobileFilterDropdowns({
  basePath,
  hidePrice,
  priceBuckets,
  storageOptions,
  ramOptions = [],
  brands,
  filters,
}: {
  basePath: string;
  hidePrice: boolean;
  priceBuckets: PriceBucket[];
  storageOptions: string[];
  ramOptions?: string[];
  brands: BrandOption[];
  filters: {
    brandSlug: string;
    minPrice: string;
    maxPrice: string;
    network: string;
    storage: string;
    ram?: string;
    sort: string;
    q?: string;
  };
}) {
  const router = useRouter();

  function navigate(overrides: Record<string, string>) {
    const merged: Record<string, string> = {
      brand: filters.brandSlug,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      network: filters.network,
      storage: filters.storage,
      ram: filters.ram || "",
      sort: filters.sort === "newest" ? "" : filters.sort,
      q: filters.q || "",
      ...overrides,
    };
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v) qs.set(k, v);
    }
    const query = qs.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  }

  const activePriceKey =
    filters.minPrice || filters.maxPrice
      ? `${filters.minPrice}-${filters.maxPrice}`
      : "";

  const activeNetStorage = filters.network
    ? `net:${filters.network}`
    : filters.storage
      ? `st:${filters.storage}`
      : "";

  return (
    <div className="grid grid-cols-3 gap-2 md:hidden">
      {!hidePrice ? (
        <select
          aria-label="Filter by price"
          value={activePriceKey}
          onChange={(e) => {
            const val = e.target.value;
            if (!val) {
              navigate({ minPrice: "", maxPrice: "" });
              return;
            }
            const [minP, maxP] = val.split("-");
            navigate({ minPrice: minP || "", maxPrice: maxP || "" });
          }}
          className="w-full truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-500 focus:outline-none"
        >
          <option value="">All Prices</option>
          {priceBuckets.map((b) => {
            const k = `${b.minPrice ?? ""}-${b.maxPrice ?? ""}`;
            return (
              <option key={b.id} value={k}>
                {b.label}
              </option>
            );
          })}
        </select>
      ) : (
        <select
          aria-label="Filter by storage"
          value={filters.storage}
          onChange={(e) => navigate({ storage: e.target.value })}
          className="w-full truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-500 focus:outline-none"
        >
          <option value="">All Storage</option>
          {storageOptions.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      )}

      <select
        aria-label="Filter by 4G/5G and storage"
        value={hidePrice ? filters.network : activeNetStorage}
        onChange={(e) => {
          const val = e.target.value;
          if (hidePrice) {
            navigate({ network: val });
            return;
          }
          if (!val) {
            navigate({ network: "", storage: "" });
          } else if (val.startsWith("net:")) {
            navigate({ network: val.slice(4), storage: "" });
          } else if (val.startsWith("st:")) {
            navigate({ network: "", storage: val.slice(3) });
          }
        }}
        className="w-full truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-500 focus:outline-none"
      >
        <option value="">All 4G/5G</option>
        <option value={hidePrice ? "5G" : "net:5G"}>5G</option>
        <option value={hidePrice ? "4G" : "net:4G"}>4G</option>
        {!hidePrice &&
          storageOptions.map((st) => (
            <option key={st} value={`st:${st}`}>
              {st}
            </option>
          ))}
      </select>

      <select
        aria-label="Filter by RAM"
        value={filters.ram || ""}
        onChange={(e) => navigate({ ram: e.target.value })}
        className="w-full truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-500 focus:outline-none"
      >
        <option value="">All RAM</option>
        {ramOptions.map((rm) => (
          <option key={rm} value={rm}>
            {rm} RAM
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by brand"
        value={filters.brandSlug}
        onChange={(e) => navigate({ brand: e.target.value })}
        className="w-full truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-emerald-500 focus:outline-none"
      >
        <option value="">All Brands</option>
        {brands.map((b) => (
          <option key={b.id} value={b.slug}>
            {b.name}
          </option>
        ))}
      </select>
    </div>
  );
}
