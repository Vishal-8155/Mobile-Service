import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { ProductCardItem } from "@/frontend/components/ProductCard";

const getCachedBrands = unstable_cache(
  () => prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
  ["catalog-brands"],
  { revalidate: 300 }
);

const getCachedStockSummary = unstable_cache(
  (excludeSellerId: string) =>
    prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        ...(excludeSellerId ? { sellerId: { not: excludeSellerId } } : {}),
      },
      select: { price: true, brandId: true, storage: true, ram: true, networkType: true },
    }),
  ["catalog-stock-summary"],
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

function buildDynamicPriceBuckets(
  stockSummary: { price: number }[]
): DynamicPriceBucket[] {
  return FIXED_PRICE_RANGES.map((range) => ({
    id: range.id,
    label: range.label,
    minPrice: range.minPrice,
    maxPrice: range.maxPrice,
    count: stockSummary.filter(
      (item) => item.price >= range.minPrice && item.price <= range.maxPrice
    ).length,
  }));
}

export async function getCatalogData(
  sp: CatalogSearchParams,
  excludeSellerId?: string
) {
  const q = sp.q?.trim() || "";
  const brandSlug = sp.brand?.trim() || "";
  const network = sp.network === "4G" || sp.network === "5G" ? sp.network : "";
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
    ...(storage ? { storage: { equals: storage, mode: "insensitive" } } : {}),
    ...(ram ? { ram: { equals: ram, mode: "insensitive" } } : {}),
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

  const [allBrands, stockSummary, total, rawProducts] = await Promise.all([
    getCachedBrands(),
    getCachedStockSummary(excludeSellerId ?? ""),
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

  const storageSet = new Set<string>(["32GB", "64GB", "128GB", "256GB"]);
  for (const item of stockSummary) {
    if (item.storage) storageSet.add(item.storage);
  }
  const storageOptions = Array.from(storageSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const ramSet = new Set<string>(["2GB", "3GB", "4GB", "6GB", "8GB"]);
  for (const item of stockSummary) {
    if (item.ram) ramSet.add(item.ram);
  }
  const ramOptions = Array.from(ramSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  return {
    products: products as ProductCardItem[],
    total,
    totalInStock: stockSummary.length,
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
