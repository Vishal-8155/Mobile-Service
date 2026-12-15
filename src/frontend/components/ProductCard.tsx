import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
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
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_2px_10px_rgba(10,46,35,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#0B3B2B] hover:shadow-[0_10px_24px_rgba(10,46,35,0.10)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f3f1ec] sm:aspect-square">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={product.title}
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <span
          className={`absolute left-3 top-3 rounded-full border bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur ${statusStyle.badgeClass}`}
        >
          {statusStyle.label}
        </span>
        <span
          className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs ${
            (product.networkType || "5G").toUpperCase() === "3G"
              ? "bg-orange-500"
              : (product.networkType || "5G").toUpperCase() === "4G"
                ? "bg-rose-600"
                : "bg-[#0142FC]"
          }`}
        >
          {product.networkType || "5G"}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <p className="text-[11px] font-medium text-emerald-700 sm:text-xs">
            {product.brand.name}
          </p>
          <div className="mt-0.5 flex items-baseline justify-between gap-2.5">
            <h3 className="min-w-0 flex-1 line-clamp-1 text-sm font-semibold text-zinc-900">
              <NetworkTitle title={product.title} networkType={product.networkType} />
            </h3>
            {!hidePrice && (
              <span className="shrink-0 tabular-nums text-sm font-bold text-zinc-900 sm:hidden">
                {formatINR(product.price)}
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
            {product.modelName}
          </p>

          {hidePrice && (
            <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Listing details checked
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap gap-1.5">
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

          <span className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/90 py-2 text-xs font-semibold text-emerald-800 transition group-hover:bg-emerald-100 sm:hidden">
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Tablet/Desktop: Full-width footer row so phone titles never truncate */}
        <div className="mt-3 hidden items-center justify-between gap-2 border-t border-zinc-100 pt-3 sm:flex">
          {!hidePrice ? (
            <span className="tabular-nums text-base font-bold text-zinc-900">
              {formatINR(product.price)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Photos &amp; specs
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-xl bg-[#0B3B2B] px-3 py-1.5 text-[11px] font-semibold text-white transition group-hover:bg-emerald-800">
            View Details
            <ArrowRight className="h-3 w-3" />
          </span>
        </div>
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
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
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
