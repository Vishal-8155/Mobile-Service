"use client";

import { useMemo, useState } from "react";
import { ProductCard, type ProductCardItem } from "./ProductCard";

interface SimilarPhonesTabsProps {
  currentPrice: number;
  currentBrandSlug: string;
  currentBrandName: string;
  phones: ProductCardItem[];
  cardBasePath?: string;
  hidePrice?: boolean;
}

export function SimilarPhonesTabs({
  currentPrice,
  currentBrandSlug,
  currentBrandName,
  phones,
  cardBasePath = "/product",
  hidePrice = false,
}: SimilarPhonesTabsProps) {
  const tabs = useMemo(() => {
    const similarPrice = hidePrice
      ? []
      : [...phones]
          .filter((p) => Math.abs(p.price - currentPrice) <= 3000)
          .sort(
            (a, b) =>
              Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice)
          )
          .slice(0, 8);

    const sameBrand = phones
      .filter((p) => p.brand.slug === currentBrandSlug)
      .slice(0, 8);

    const allOther = [...phones]
      .sort(
        (a, b) =>
          Math.abs(a.price - currentPrice) - Math.abs(b.price - currentPrice)
      )
      .slice(0, 8);

    const list: { id: string; label: string; items: ProductCardItem[] }[] = [];
    if (similarPrice.length > 0) {
      list.push({ id: "price", label: "Similar price", items: similarPrice });
    }
    if (sameBrand.length > 0) {
      list.push({
        id: "brand",
        label: `More ${currentBrandName}`,
        items: sameBrand,
      });
    }
    if (allOther.length > 0) {
      list.push({ id: "all", label: "All phones", items: allOther });
    }
    return list;
  }, [phones, currentPrice, currentBrandSlug, currentBrandName, hidePrice]);

  const [selectedTab, setSelectedTab] = useState<string>(tabs[0]?.id ?? "all");

  if (tabs.length === 0) return null;

  const activeTab = tabs.find((t) => t.id === selectedTab) ?? tabs[0];

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-semibold text-zinc-900">
          Similar phones
        </h2>

        <div
          role="tablist"
          aria-label="Similar phone categories"
          className="flex flex-wrap gap-2"
        >
          {tabs.map((tab) => {
            const active = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {tab.label} ({tab.items.length})
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {activeTab.items.map((item) => (
          <ProductCard
            key={item.id}
            product={item}
            basePath={cardBasePath}
            hidePrice={hidePrice}
          />
        ))}
      </div>
    </section>
  );
}
