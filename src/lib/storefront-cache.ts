import { revalidateTag, unstable_cache } from "next/cache";
import { InventoryStatus, ProductStatus, ReviewStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { calcDiscountPercent } from "./format";
import { ProductCardData } from "@/components/store/ProductCard";

export function invalidateCatalogCache() {
  try {
    revalidateTag("catalog", "max");
  } catch {
    // ignore outside request context
  }
}

export function invalidateSettingsCache() {
  try {
    revalidateTag("settings", "max");
  } catch {
    // ignore outside request context
  }
}

const cardSelect = {
  id: true,
  slug: true,
  title: true,
  ram: true,
  storage: true,
  color: true,
  conditionGrade: true,
  batteryHealth: true,
  mrp: true,
  sellingPrice: true,
  promoPrice: true,
  warrantyMonths: true,
  isVerified: true,
  isTrending: true,
  isBestSeller: true,
  isSampleData: true,
  salesCount: true,
  brand: { select: { name: true, slug: true } },
  images: {
    orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
    take: 1,
    select: { url: true, altText: true },
  },
  _count: {
    select: {
      units: { where: { status: InventoryStatus.AVAILABLE } },
    },
  },
};

export const getCachedHomeData = unstable_cache(
  async () => {
    const [brands, allPublishedRaw, approvedReviews, activeCoupons] =
      await Promise.all([
        prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.product.findMany({
          where: {
            status: ProductStatus.PUBLISHED,
            units: { some: { status: InventoryStatus.AVAILABLE } },
          },
          orderBy: { createdAt: "desc" },
          select: cardSelect,
        }),
        prisma.review.findMany({
          where: { status: ReviewStatus.APPROVED },
          include: {
            customer: { select: { name: true } },
            product: { select: { title: true, slug: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        }),
        prisma.coupon.findMany({
          where: { isActive: true },
          take: 3,
          orderBy: { createdAt: "desc" },
        }),
      ]);

    const allCards: Array<
      ProductCardData & {
        isTrending: boolean;
        isBestSeller: boolean;
        salesCount: number;
      }
    > = allPublishedRaw.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      ram: p.ram,
      storage: p.storage,
      color: p.color,
      conditionGrade: p.conditionGrade,
      batteryHealth: p.batteryHealth,
      mrp: p.mrp,
      sellingPrice: p.sellingPrice,
      promoPrice: p.promoPrice,
      warrantyMonths: p.warrantyMonths,
      isVerified: p.isVerified,
      isSampleData: p.isSampleData,
      brand: p.brand,
      images: p.images,
      availableStock: p._count.units,
      discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
      isTrending: p.isTrending,
      isBestSeller: p.isBestSeller,
      salesCount: p.salesCount,
    }));

    return { brands, allCards, approvedReviews, activeCoupons };
  },
  ["home-catalog-v1"],
  { revalidate: 60, tags: ["catalog"] }
);

export const getCachedBrands = unstable_cache(
  async () => {
    return prisma.brand.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, slug: true, description: true },
    });
  },
  ["brands-list-v1"],
  { revalidate: 120, tags: ["catalog"] }
);

export const getCachedInitialCatalogue = unstable_cache(
  async (brandSlug?: string) => {
    const where = {
      status: ProductStatus.PUBLISHED,
      units: { some: { status: InventoryStatus.AVAILABLE } },
      ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }, { createdAt: "desc" }],
        take: 12,
        select: cardSelect,
      }),
      prisma.product.count({ where }),
    ]);

    const products: ProductCardData[] = rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      ram: p.ram,
      storage: p.storage,
      color: p.color,
      conditionGrade: p.conditionGrade,
      batteryHealth: p.batteryHealth,
      mrp: p.mrp,
      sellingPrice: p.sellingPrice,
      promoPrice: p.promoPrice,
      warrantyMonths: p.warrantyMonths,
      isVerified: p.isVerified,
      isSampleData: p.isSampleData,
      brand: p.brand,
      images: p.images,
      availableStock: p._count.units,
      discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
    }));

    return {
      products,
      total,
      totalPages: Math.max(1, Math.ceil(total / 12)),
    };
  },
  ["initial-catalogue-v2"],
  { revalidate: 60, tags: ["catalog"] }
);

export const getCachedProductDetail = unstable_cache(
  async (slug: string) => {
    const product = await prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        sku: true,
        title: true,
        modelName: true,
        brandId: true,
        ram: true,
        storage: true,
        color: true,
        networkType: true,
        os: true,
        processor: true,
        displaySize: true,
        cameraSpecs: true,
        mrp: true,
        sellingPrice: true,
        promoPrice: true,
        conditionGrade: true,
        batteryHealth: true,
        warrantyMonths: true,
        warrantySummary: true,
        returnDays: true,
        returnEligible: true,
        accessoriesIncluded: true,
        description: true,
        isVerified: true,
        isSampleData: true,
        status: true,
        ratingAvg: true,
        reviewCount: true,
        seoTitle: true,
        seoDescription: true,
        brand: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          select: { id: true, url: true, altText: true, angle: true },
        },
        units: {
          where: { status: InventoryStatus.AVAILABLE },
          select: {
            id: true,
            unitCode: true,
            batteryHealth: true,
            conditionNotes: true,
          },
          take: 10,
        },
        inspection: true,
        reviews: {
          where: { status: ReviewStatus.APPROVED },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            title: true,
            comment: true,
            isVerifiedBuyer: true,
            adminReply: true,
            createdAt: true,
            customer: { select: { name: true } },
          },
        },
      },
    });

    if (
      !product ||
      product.status === ProductStatus.DRAFT ||
      product.status === ProductStatus.ARCHIVED
    ) {
      return null;
    }

    const relatedRaw = await prisma.product.findMany({
      where: {
        id: { not: product.id },
        status: ProductStatus.PUBLISHED,
        units: { some: { status: InventoryStatus.AVAILABLE } },
        OR: [{ brandId: product.brandId }, { os: product.os }],
      },
      take: 4,
      select: cardSelect,
    });

    const relatedProducts: ProductCardData[] = relatedRaw.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      ram: p.ram,
      storage: p.storage,
      color: p.color,
      conditionGrade: p.conditionGrade,
      batteryHealth: p.batteryHealth,
      mrp: p.mrp,
      sellingPrice: p.sellingPrice,
      promoPrice: p.promoPrice,
      warrantyMonths: p.warrantyMonths,
      isVerified: p.isVerified,
      isSampleData: p.isSampleData,
      brand: p.brand,
      images: p.images,
      availableStock: p._count.units,
      discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
    }));

    return { product, relatedProducts };
  },
  ["product-detail-v1"],
  { revalidate: 60, tags: ["catalog"] }
);
