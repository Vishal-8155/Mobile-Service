import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { normalizeMemorySpec } from "./validation";
import type { ProductCardItem } from "@/frontend/components/ProductCard";

const FIXED_PRICE_RANGES: Array<{
  id: string;
  label: string;
  minPrice: number;
  maxPrice: number;
}> = [
  { id: "5000-6999", label: "₹5,000 – ₹6,999", minPrice: 5000, maxPrice: 6999 },
  { id: "7000-9999", label: "₹7,000 – ₹9,999", minPrice: 7000, maxPrice: 9999 },
  { id: "10000-11999", label: "₹10,000 – ₹11,999", minPrice: 10000, maxPrice: 11999 },
  { id: "12000-14999", label: "₹12,000 – ₹14,999", minPrice: 12000, maxPrice: 14999 },
  { id: "15000-19999", label: "₹15,000 – ₹19,999", minPrice: 15000, maxPrice: 19999 },
];

const getCachedBrands = unstable_cache(
  () => prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
  ["catalog-brands"],
  { revalidate: 300 }
);

/**
 * Aggregates filter counts in Postgres so the cached payload stays tiny (< 5 KB)
 * regardless of catalog size (avoids Next.js 2 MB unstable_cache cliff).
 */
const getCachedCatalogFacets = unstable_cache(
  async () => {
    const [priceAggRows, brandCountsRaw, storageRows, ramRows] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          total_in_stock: bigint | number;
          b0: bigint | number;
          b1: bigint | number;
          b2: bigint | number;
          b3: bigint | number;
          b4: bigint | number;
        }>
      >`
        SELECT
          COUNT(*)::bigint AS total_in_stock,
          COUNT(*) FILTER (WHERE price >= 5000 AND price <= 6999)::bigint AS b0,
          COUNT(*) FILTER (WHERE price >= 7000 AND price <= 9999)::bigint AS b1,
          COUNT(*) FILTER (WHERE price >= 10000 AND price <= 11999)::bigint AS b2,
          COUNT(*) FILTER (WHERE price >= 12000 AND price <= 14999)::bigint AS b3,
          COUNT(*) FILTER (WHERE price >= 15000 AND price <= 19999)::bigint AS b4
        FROM "Product"
        WHERE status = 'PUBLISHED'
      `,
      prisma.product.groupBy({
        by: ["brandId"],
        where: { status: "PUBLISHED" },
        _count: { _all: true },
      }),
      prisma.product.groupBy({
        by: ["storage"],
        where: { status: "PUBLISHED" },
      }),
      prisma.product.groupBy({
        by: ["ram"],
        where: { status: "PUBLISHED" },
      }),
    ]);

    const agg = priceAggRows[0];
    return {
      totalInStock: Number(agg?.total_in_stock ?? 0),
      priceBucketCounts: [
        Number(agg?.b0 ?? 0),
        Number(agg?.b1 ?? 0),
        Number(agg?.b2 ?? 0),
        Number(agg?.b3 ?? 0),
        Number(agg?.b4 ?? 0),
      ],
      brandCounts: brandCountsRaw.map((row) => ({
        brandId: row.brandId,
        count: row._count._all,
      })),
      storageValues: storageRows.map((r) => r.storage).filter(Boolean),
      ramValues: ramRows.map((r) => r.ram).filter(Boolean),
    };
  },
  ["catalog-facets-v2"],
  { revalidate: 30 }
);

export interface CatalogSearchParams {
  q?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  network?: string;
  storage?: string;
  ram?: string;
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

function buildMemoryFilterVariants(raw: string): string[] {
  const normalized = normalizeMemorySpec(raw);
  const digitsOnly = normalized.replace(/(GB|TB)$/i, "");
  return Array.from(new Set([raw.trim(), normalized, digitsOnly].filter(Boolean)));
}

export async function getCatalogData(
  sp: CatalogSearchParams,
  excludeSellerId?: string
) {
  const q = sp.q?.trim() || "";
  const brandSlug = sp.brand?.trim() || "";
  const network =
    sp.network === "3G" || sp.network === "4G" || sp.network === "5G"
      ? sp.network
      : "";
  const storage = sp.storage?.trim() || "";
  const ram = sp.ram?.trim() || "";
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
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { modelName: { contains: q, mode: "insensitive" } },
            { storage: { contains: q, mode: "insensitive" } },
            { ram: { contains: q, mode: "insensitive" } },
            { brand: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    ...(network ? { networkType: network } : {}),
    ...(storage
      ? { storage: { in: buildMemoryFilterVariants(storage), mode: "insensitive" } }
      : {}),
    ...(ram
      ? { ram: { in: buildMemoryFilterVariants(ram), mode: "insensitive" } }
      : {}),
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

  const [allBrands, facets, sellerOwnPublished, total, rawProducts] = await Promise.all([
    getCachedBrands(),
    getCachedCatalogFacets(),
    excludeSellerId
      ? prisma.product.findMany({
          where: { status: "PUBLISHED", sellerId: excludeSellerId },
          select: { price: true, brandId: true },
        })
      : Promise.resolve([] as Array<{ price: number; brandId: string }>),
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        modelName: true,
        ram: true,
        storage: true,
        networkType: true,
        price: true,
        condition: true,
        status: true,
        brandId: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    }),
  ]);

  const brandById = new Map(allBrands.map((b) => [b.id, b]));
  const products: ProductCardItem[] = rawProducts.map(({ brandId, ...rest }) => {
    const b = brandById.get(brandId);
    return {
      ...rest,
      brand: { name: b?.name ?? "", slug: b?.slug ?? "" },
    };
  });

  const bucketCounts = [...facets.priceBucketCounts];
  const brandCounts = new Map<string, number>(
    facets.brandCounts.map((bc) => [bc.brandId, bc.count])
  );
  for (const own of sellerOwnPublished) {
    brandCounts.set(own.brandId, Math.max(0, (brandCounts.get(own.brandId) ?? 0) - 1));
    FIXED_PRICE_RANGES.forEach((r, idx) => {
      if (own.price >= r.minPrice && own.price <= r.maxPrice) {
        bucketCounts[idx] = Math.max(0, (bucketCounts[idx] ?? 0) - 1);
      }
    });
  }

  const priceBuckets: DynamicPriceBucket[] = FIXED_PRICE_RANGES.map((range, idx) => ({
    id: range.id,
    label: range.label,
    minPrice: range.minPrice,
    maxPrice: range.maxPrice,
    count: bucketCounts[idx] ?? 0,
  })).filter(
    (b) =>
      b.count > 0 ||
      (minPriceNum !== undefined &&
        maxPriceNum !== undefined &&
        b.minPrice === minPriceNum &&
        b.maxPrice === maxPriceNum)
  );

  const brands: DynamicBrandOption[] = allBrands
    .map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      count: brandCounts.get(b.id) ?? 0,
    }))
    .filter((b) => b.count > 0 || b.slug === brandSlug);

  const storageSet = new Set<string>([
    "32GB",
    "64GB",
    "128GB",
    "256GB",
    ...facets.storageValues.map(normalizeMemorySpec).filter(Boolean),
  ]);
  const storageOptions = Array.from(storageSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const ramSet = new Set<string>([
    "2GB",
    "3GB",
    "4GB",
    "6GB",
    "8GB",
    ...facets.ramValues.map(normalizeMemorySpec).filter(Boolean),
  ]);
  const ramOptions = Array.from(ramSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  return {
    products: products as ProductCardItem[],
    total,
    totalInStock: Math.max(0, facets.totalInStock - sellerOwnPublished.length),
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    priceBuckets,
    brands,
    storageOptions,
    ramOptions,
    filters: {
      q,
      brandSlug,
      minPrice: minPriceNum !== undefined ? String(minPriceNum) : "",
      maxPrice: maxPriceNum !== undefined ? String(maxPriceNum) : "",
      network,
      storage,
      ram,
      sort,
    },
  };
}
