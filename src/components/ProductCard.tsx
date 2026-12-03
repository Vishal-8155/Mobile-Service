import Link from "next/link";
import type { ProductCondition, ProductStatus } from "@prisma/client";
import { CONDITION_LABELS, formatINR } from "@/lib/format";
import { resolveProductImageUrl } from "@/lib/phone-images";
import { PRODUCT_STATUS_STYLES } from "./status";

export interface ProductCardItem {
  id: string;
  slug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  price: number;
  condition: ProductCondition;
  status: ProductStatus;
  brand: { name: string; slug: string };
  seller: { shopName: string };
  images: { url: string }[];
}

export function ProductCard({ product }: { product: ProductCardItem }) {
  const imageUrl = resolveProductImageUrl(product.images[0]?.url, product.slug);
  const statusStyle = PRODUCT_STATUS_STYLES[product.status];

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-emerald-300 hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-zinc-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={product.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span
          className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
        >
          {statusStyle.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            {product.brand.name}
          </p>
          <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-zinc-900">
            {product.title}
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            {product.ram} • {product.storage} • {CONDITION_LABELS[product.condition]}
          </p>
        </div>

        <div className="mt-3 flex items-baseline justify-between border-t border-zinc-100 pt-3">
          <span className="tabular-nums text-base font-bold text-zinc-900">
            {formatINR(product.price)}
          </span>
          <span className="max-w-[120px] truncate text-[11px] text-zinc-500">
            {product.seller.shopName}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({
  products,
  emptyMessage = "No smartphones match your filters.",
}: {
  products: ProductCardItem[];
  emptyMessage?: string;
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
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
