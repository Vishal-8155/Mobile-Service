"use client";

import { useRouter } from "next/navigation";
import { LayoutGrid, Signal } from "lucide-react";
import { BrandLabel } from "./BrandLogo";
import { CustomSelect, type CustomSelectOption } from "./CustomSelect";

type SelectOption = CustomSelectOption;

function FilterSelect({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  options: SelectOption[];
  onChange: (val: string) => void;
}) {
  return (
    <CustomSelect
      ariaLabel={ariaLabel}
      value={value}
      options={options}
      onChange={onChange}
      variant="pill"
      highlightActive
    />
  );
}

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

  const hasActivePillFilter = Boolean(
    filters.brandSlug || filters.network || filters.storage || filters.ram || activePriceKey || filters.q || filters.sort !== "newest"
  );

  return (
    <div className="space-y-2.5 md:hidden">
      {/* Horizontal Quick-Filter Pill Bar */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() =>
            navigate({
              q: "",
              sort: "",
              brand: "",
              network: "",
              storage: "",
              ram: "",
              minPrice: "",
              maxPrice: "",
            })
          }
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            !hasActivePillFilter
              ? "border-[#0B3B2B] bg-[#0B3B2B] text-white"
              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          All Phones
        </button>

        {brands.slice(0, 4).map((b) => {
          const active = filters.brandSlug === b.slug;
          return (
            <button
              key={b.id}
              aria-pressed={active}
              type="button"
              onClick={() => navigate({ brand: active ? "" : b.slug })}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-[#0B3B2B] bg-[#0B3B2B] text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <BrandLabel slug={b.slug} name={b.name} />
            </button>
          );
        })}

        {(["5G", "4G", "3G"] as const).map((net) => {
          const active = filters.network === net;
          return (
            <button
              key={net}
              aria-pressed={active}
              type="button"
              onClick={() => navigate({ network: active ? "" : net })}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-[#0B3B2B] bg-[#0B3B2B] text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <Signal className="h-3.5 w-3.5" />
              {net}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {!hidePrice && (
          <FilterSelect
            ariaLabel="Filter by price"
            value={activePriceKey}
            options={[
              { value: "", label: "Price" },
              ...priceBuckets.map((b) => ({
                value: `${b.minPrice ?? ""}-${b.maxPrice ?? ""}`,
                label: b.label,
              })),
            ]}
            onChange={(val) => {
              if (!val) {
                navigate({ minPrice: "", maxPrice: "" });
                return;
              }
              const [minP, maxP] = val.split("-");
              navigate({ minPrice: minP || "", maxPrice: maxP || "" });
            }}
          />
        )}

        <FilterSelect
          ariaLabel="Filter by 3G/4G/5G"
          value={filters.network}
          options={[
            { value: "", label: "Network" },
            { value: "5G", label: "5G" },
            { value: "4G", label: "4G" },
            { value: "3G", label: "3G" },
          ]}
          onChange={(val) => navigate({ network: val })}
        />

        <FilterSelect
          ariaLabel="Filter by storage (ROM)"
          value={filters.storage}
          options={[
            { value: "", label: "Storage" },
            ...storageOptions.map((st) => ({ value: st, label: st })),
          ]}
          onChange={(val) => navigate({ storage: val })}
        />

        <FilterSelect
          ariaLabel="Filter by RAM"
          value={filters.ram || ""}
          options={[
            { value: "", label: "RAM" },
            ...ramOptions.map((rm) => ({ value: rm, label: rm })),
          ]}
          onChange={(val) => navigate({ ram: val })}
        />

        <div className={!hidePrice ? "col-span-2" : ""}>
          <FilterSelect
            ariaLabel="Filter by brand"
            value={filters.brandSlug}
            options={[
              { value: "", label: "Brand" },
              ...brands.map((b) => ({ value: b.slug, label: b.name })),
            ]}
            onChange={(val) => navigate({ brand: val })}
          />
        </div>
      </div>
    </div>
  );
}
