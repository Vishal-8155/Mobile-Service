import Link from "next/link";
import type { ProductCondition, ProductStatus } from "@prisma/client";
import { CONDITION_LABELS, formatINR } from "@/backend/lib/format";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";
import { PRODUCT_STATUS_STYLES } from "./status";
import { NetworkTitle } from "./NetworkTitle";

export interface ProductCardItem {
  id: string;
  slug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  networkType?: string;
  price: number;
  condition: ProductCondition;
  status: ProductStatus;
  brand: { name: string; slug: string };
  seller?: { shopName: string };
  images: { url: string }[];
}

export function ProductCard({
  product,
  basePath = "/product",
  hidePrice = false,
}: {
  product: ProductCardItem;
  basePath?: string;
  hidePrice?: boolean;
}) {
  const imageUrl = resolveProductImageUrl(product.images[0]?.url, product.slug);
  const statusStyle = PRODUCT_STATUS_STYLES[product.status];

  return (
    <Link
      href={`${basePath}/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-emerald-400"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={product.title}
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span
          className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
        >
          {statusStyle.label}
        </span>
        <span
          className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs ${
            (product.networkType || "5G").toUpperCase() === "4G"
              ? "bg-rose-600"
              : "bg-[#0142FC]"
          }`}
        >
          {product.networkType || "5G"}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">
            {product.brand.name}
          </p>
          <h3 className="mt-0.5 line-clamp-1 text-sm font-semibold text-zinc-900">
            <NetworkTitle title={product.title} networkType={product.networkType} />
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
            {product.modelName}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                /256|512|1TB/i.test(product.storage)
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : /128/i.test(product.storage)
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {product.storage}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
              {product.ram}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
              {CONDITION_LABELS[product.condition]}
            </span>
          </div>
        </div>

        {!hidePrice && (
          <div className="mt-3 flex items-baseline justify-between border-t border-zinc-100 pt-3">
            <span className="tabular-nums text-base font-semibold text-zinc-900">
              {formatINR(product.price)}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductGrid({
  products,
  emptyMessage = "No smartphones match your filters.",
  cardBasePath = "/product",
  hidePrice = false,
}: {
  products: ProductCardItem[];
  emptyMessage?: string;
  cardBasePath?: string;
  hidePrice?: boolean;
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
        <p className="text-sm text-zinc-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          basePath={cardBasePath}
          hidePrice={hidePrice}
        />
      ))}
    </div>
  );
}
