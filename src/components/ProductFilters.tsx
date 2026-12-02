"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

export function ProductFilters({
  brands,
  initialBrand,
  initialMinPrice,
  initialMaxPrice,
  initialSort,
}: {
  brands: BrandOption[];
  initialBrand: string;
  initialMinPrice: string;
  initialMaxPrice: string;
  initialSort: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [brand, setBrand] = useState(initialBrand);
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);
  const [sort, setSort] = useState(initialSort);

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (brand) params.set("brand", brand);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (sort && sort !== "newest") params.set("sort", sort);
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/mobiles?${qs}` : "/mobiles");
    });
  }

  function clearFilters() {
    setBrand("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    startTransition(() => {
      router.push("/mobiles");
    });
  }

  return (
    <form
      onSubmit={applyFilters}
      className="grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-600">Brand</label>
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="input"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-600">
          Min Price (₹)
        </label>
        <input
          type="number"
          min={0}
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
          placeholder="e.g. 10000"
          className="input"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-600">
          Max Price (₹)
        </label>
        <input
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g. 50000"
          className="input"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-zinc-600">Sort</label>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="input"
        >
          <option value="newest">Newest First</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      <div className="flex items-end gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Loading..." : "Apply"}
        </button>
        <button
          type="button"
          onClick={clearFilters}
          disabled={isPending}
          className="rounded-xl border border-zinc-200 px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          Reset
        </button>
      </div>
    </form>
  );
}
