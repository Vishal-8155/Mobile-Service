"use client";

import React, { useState } from "react";
import { ProductCard, ProductCardData } from "./ProductCard";
import { QuickViewModal } from "./QuickViewModal";

export function ProductSectionGrid({
  products,
  columns = 4,
}: {
  products: ProductCardData[];
  columns?: 3 | 4;
}) {
  const [quickViewProduct, setQuickViewProduct] = useState<ProductCardData | null>(null);

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        No matching smartphones available right now.
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          columns === 3 ? "lg:grid-cols-3" : "md:grid-cols-3 xl:grid-cols-4"
        } gap-4 sm:gap-5`}
      >
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onQuickView={(p) => setQuickViewProduct(p)}
          />
        ))}
      </div>
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
