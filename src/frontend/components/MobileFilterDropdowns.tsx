"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, LayoutGrid, Signal } from "lucide-react";
import { BrandLabel } from "./BrandLogo";

interface SelectOption {
  value: string;
  label: string;
}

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
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) ?? options[0];
  const isFiltered = Boolean(value);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition ${
          open || isFiltered
            ? "border-[#0B3B2B] bg-emerald-50/70 text-[#0B3B2B]"
            : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
        }`}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${
            open ? "rotate-180 text-[#0B3B2B]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value || "__all"}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  if (opt.value !== value) onChange(opt.value);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                  active
                    ? "bg-emerald-50 font-semibold text-[#0B3B2B]"
                    : "text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0B3B2B]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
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

  const activeNetStorage = filters.network
    ? `net:${filters.network}`
    : filters.storage
      ? `st:${filters.storage}`
      : "";

  const hasActivePillFilter = Boolean(
    filters.brandSlug || filters.network || filters.storage || filters.ram
  );

  return (
    <div className="space-y-2.5 md:hidden">
      {/* Horizontal Quick-Filter Pill Bar */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() =>
            navigate({
              brand: "",
              network: "",
              storage: "",
              ram: "",
              minPrice: "",
              maxPrice: "",
            })
          }
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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
              type="button"
              onClick={() => navigate({ brand: active ? "" : b.slug })}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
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
              type="button"
              onClick={() => navigate({ network: active ? "" : net })}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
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
        {!hidePrice ? (
          <FilterSelect
            ariaLabel="Filter by price"
            value={activePriceKey}
            options={[
              { value: "", label: "All Prices" },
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
        ) : (
          <FilterSelect
            ariaLabel="Filter by storage"
            value={filters.storage}
            options={[
              { value: "", label: "All Storage" },
              ...storageOptions.map((st) => ({ value: st, label: st })),
            ]}
            onChange={(val) => navigate({ storage: val })}
          />
        )}

        <FilterSelect
          ariaLabel="Filter by 3G/4G/5G and storage"
          value={hidePrice ? filters.network : activeNetStorage}
          options={[
            { value: "", label: "All 3G/4G/5G" },
            { value: hidePrice ? "5G" : "net:5G", label: "5G" },
            { value: hidePrice ? "4G" : "net:4G", label: "4G" },
            { value: hidePrice ? "3G" : "net:3G", label: "3G" },
            ...(!hidePrice
              ? storageOptions.map((st) => ({ value: `st:${st}`, label: st }))
              : []),
          ]}
          onChange={(val) => {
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
        />

        <FilterSelect
          ariaLabel="Filter by RAM"
          value={filters.ram || ""}
          options={[
            { value: "", label: "All RAM" },
            ...ramOptions.map((rm) => ({ value: rm, label: `${rm} RAM` })),
          ]}
          onChange={(val) => navigate({ ram: val })}
        />

        <FilterSelect
          ariaLabel="Filter by brand"
          value={filters.brandSlug}
          options={[
            { value: "", label: "All Brands" },
            ...brands.map((b) => ({ value: b.slug, label: b.name })),
          ]}
          onChange={(val) => navigate({ brand: val })}
        />
      </div>
    </div>
  );
}
