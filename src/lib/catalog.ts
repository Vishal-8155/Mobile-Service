import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { ProductCardItem } from "@/components/ProductCard";

export interface CatalogSearchParams {
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  page?: string;
}

export interface DynamicPriceBucket {
  id: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
  count: number;
}

export interface DynamicBrandOption {
  id: string;
  name: string;
  slug: string;
  count: number;
}

const PAGE_SIZE = 12;

function buildDynamicPriceBuckets(
  stockSummary: { price: number }[]
): DynamicPriceBucket[] {
  const buckets = new Map<
    string,
    { sortKey: number; label: string; minPrice?: number; maxPrice?: number; count: number }
  >();

  for (const item of stockSummary) {
    if (item.price < 4000) {
      const id = "under-4000";
      const existing = buckets.get(id);
      if (existing) {
        existing.count += 1;
      } else {
        buckets.set(id, {
          sortKey: 0,
          label: "Under ₹4,000",
          maxPrice: 3999,
          count: 1,
        });
      }
      continue;
    }

    const base = Math.floor(item.price / 1000) * 1000;
    const max = base + 999;
    const id = `${base}-${max}`;
    const existing = buckets.get(id);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(id, {
        sortKey: base,
        label: `₹${base.toLocaleString("en-IN")} – ₹${max.toLocaleString("en-IN")}`,
        minPrice: base,
        maxPrice: max,
        count: 1,
      });
    }
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[1].sortKey - b[1].sortKey)
    .map(([id, b]) => ({
      id,
      label: b.label,
      minPrice: b.minPrice,
      maxPrice: b.maxPrice,
      count: b.count,
    }));
}

export async function getCatalogData(
  sp: CatalogSearchParams,
  excludeSellerId?: string
) {
  const brandSlug = sp.brand?.trim() || "";
  const minPriceNum =
    sp.minPrice !== undefined && sp.minPrice !== "" && Number.isFinite(Number(sp.minPrice))
      ? Number(sp.minPrice)
      : undefined;
  const maxPriceNum =
    sp.maxPrice !== undefined && sp.maxPrice !== "" && Number.isFinite(Number(sp.maxPrice))
      ? Number(sp.maxPrice)
      : undefined;
  const sort = sp.sort || "newest";
  const page = Math.max(1, Number(sp.page) || 1);

  const baseWhere: Prisma.ProductWhereInput = {
    status: "PUBLISHED",
    ...(excludeSellerId ? { sellerId: { not: excludeSellerId } } : {}),
  };

  const where: Prisma.ProductWhereInput = {
    ...baseWhere,
    ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    ...(minPriceNum !== undefined || maxPriceNum !== undefined
      ? {
          price: {
            ...(minPriceNum !== undefined ? { gte: minPriceNum } : {}),
            ...(maxPriceNum !== undefined ? { lte: maxPriceNum } : {}),
          },
        }
      : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price_asc"
      ? { price: "asc" }
      : sort === "price_desc"
        ? { price: "desc" }
        : { createdAt: "desc" };

  const [allBrands, stockSummary, total, products] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({
      where: baseWhere,
      select: { price: true, brandId: true },
    }),
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        brand: { select: { name: true, slug: true } },
        seller: { select: { shopName: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
    }),
  ]);

  const priceBuckets = buildDynamicPriceBuckets(stockSummary);

  const brandCounts = new Map<string, number>();
  for (const item of stockSummary) {
    brandCounts.set(item.brandId, (brandCounts.get(item.brandId) ?? 0) + 1);
  }

  const brands: DynamicBrandOption[] = allBrands
    .map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      count: brandCounts.get(b.id) ?? 0,
    }))
    .filter((b) => b.count > 0 || b.slug === brandSlug);

  return {
    products: products as ProductCardItem[],
    total,
    totalInStock: stockSummary.length,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    priceBuckets,
    brands,
    filters: {
      brandSlug,
      minPrice: minPriceNum !== undefined ? String(minPriceNum) : "",
      maxPrice: maxPriceNum !== undefined ? String(maxPriceNum) : "",
      sort,
    },
  };
}
