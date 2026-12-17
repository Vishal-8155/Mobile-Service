import Link from "next/link";
import { ArrowUpRight, SearchX } from "lucide-react";
import type { ProductCondition, ProductStatus } from "@prisma/client";
import { CONDITION_LABELS, formatINR } from "@/backend/lib/format";
import { resolveProductImageUrl } from "@/backend/lib/phone-images";
import { PRODUCT_STATUS_STYLES } from "./status";
import { CompareGrid } from "./CompareGrid";
import { ListingPhoto } from "./ListingPhoto";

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
  embedded = false,
  basePath = "/product",
  hidePrice = false,
}: {
  product: ProductCardItem;
  embedded?: boolean;
  basePath?: string;
  hidePrice?: boolean;
}) {
  const imageUrl = product.images[0]?.url ? resolveProductImageUrl(product.images[0].url, product.slug) : "";
  const statusStyle = PRODUCT_STATUS_STYLES[product.status];

  return (
    <Link
      href={`${basePath}/${product.slug}`}
      className={`group flex flex-1 flex-col overflow-hidden bg-white focus-visible:-outline-offset-4 ${embedded ? "" : "rounded-2xl border border-zinc-200 hover:border-emerald-700"}`}
    >
      <div className="relative aspect-square overflow-hidden bg-[#f1f3ef] sm:aspect-[6/5]">
        <ListingPhoto
          src={imageUrl}
          alt={product.title}
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
        />
        <span className={`absolute top-2 left-2 rounded-full border bg-white px-2 py-1 text-[10px] font-bold sm:top-3 sm:left-3 sm:text-[11px] ${statusStyle.badgeClass}`}>
          {statusStyle.label}
        </span>
        {product.networkType && (
          <span className={`absolute top-2 right-2 rounded-md px-1.5 py-1 text-[10px] font-bold text-white sm:top-3 sm:right-3 sm:text-[11px] ${product.networkType === "5G" ? "bg-[#0142fc]" : "bg-zinc-800"}`}>
            {product.networkType}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-[11px] font-bold tracking-wide text-emerald-800">{product.brand.name}</p>
        <h3 className="mt-1 text-sm font-bold leading-snug tracking-tight text-zinc-900 [overflow-wrap:anywhere] sm:text-base">{product.title}</h3>
        <p className="mt-1 text-xs text-zinc-600 [overflow-wrap:anywhere]">{product.modelName}</p>
        <div className="mt-auto pt-3">
          <p className="text-xs font-medium text-zinc-700">{product.storage} · {product.ram} RAM</p>
          <p className="mt-1 text-xs text-zinc-600">{CONDITION_LABELS[product.condition]} condition</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {!hidePrice && <strong className="text-base text-zinc-900 tabular-nums sm:text-lg">{formatINR(product.price)}</strong>}
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 group-hover:underline">
              View Details <ArrowUpRight size={15} aria-hidden />
            </span>
          </div>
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
        <SearchX size={30} className="mx-auto mb-4 text-emerald-700" aria-hidden />
        <p className="text-sm text-zinc-700">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <CompareGrid
      key={products.map(product => product.id).join(",")}
      dealer={!hidePrice}
      entries={products.map(product => ({
        title: product.title,
        href: `${cardBasePath}/${product.slug}`,
        image: product.images[0]?.url ? resolveProductImageUrl(product.images[0].url, product.slug) : "",
        specs: {
          Model: product.modelName,
          Storage: product.storage,
          RAM: product.ram,
          Network: product.networkType || "Unknown",
          Condition: CONDITION_LABELS[product.condition],
          ...(!hidePrice && { Price: formatINR(product.price) }),
        },
        card: <ProductCard embedded product={product} basePath={cardBasePath} hidePrice={hidePrice} />,
      }))}
    />
  );
}
