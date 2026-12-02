import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { InventoryStatus, Prisma, ProductStatus } from "@prisma/client";
import { calcDiscountPercent } from "@/lib/format";
import { getAvailableCountMap, releaseExpiredReservations } from "@/lib/inventory";

export async function GET(req: NextRequest) {
  try {
    await releaseExpiredReservations();

    const sp = req.nextUrl.searchParams;
    const mode = sp.get("mode");
    const q = sp.get("q")?.trim() ?? "";

    // Fast autocomplete suggestions
    if (mode === "suggest") {
      if (!q) return NextResponse.json({ suggestions: [] });
      const items = await prisma.product.findMany({
        where: {
          status: ProductStatus.PUBLISHED,
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { modelName: { contains: q, mode: "insensitive" } },
            { brand: { name: { contains: q, mode: "insensitive" } } },
            { storage: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          slug: true,
          title: true,
          sellingPrice: true,
          promoPrice: true,
          storage: true,
          ram: true,
          conditionGrade: true,
          brand: { select: { name: true, slug: true } },
          images: {
            where: { isPrimary: true },
            take: 1,
            select: { url: true },
          },
        },
        take: 7,
        orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }],
      });
      return NextResponse.json({ suggestions: items });
    }

    const brandsParam = sp.get("brand");
    const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;
    const storageParam = sp.get("storage");
    const ramParam = sp.get("ram");
    const minBattery = sp.get("minBattery") ? Number(sp.get("minBattery")) : undefined;
    const conditionParam = sp.get("condition");
    const colorParam = sp.get("color");
    const osParam = sp.get("os");
    const networkParam = sp.get("network");
    const minWarranty = sp.get("warranty") ? Number(sp.get("warranty")) : undefined;
    const availability = sp.get("availability") ?? "in_stock"; // all | in_stock
    const sort = sp.get("sort") ?? "recommended";
    const page = Math.max(1, Number(sp.get("page") ?? 1));
    const limit = Math.min(48, Math.max(1, Number(sp.get("limit") ?? 12)));

    const where: Prisma.ProductWhereInput = {
      status:
        availability === "all"
          ? { in: [ProductStatus.PUBLISHED, ProductStatus.OUT_OF_STOCK] }
          : ProductStatus.PUBLISHED,
    };

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { modelName: { contains: q, mode: "insensitive" } },
        { color: { contains: q, mode: "insensitive" } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    if (brandsParam) {
      const brandSlugs = brandsParam.split(",").map((b) => b.trim().toLowerCase()).filter(Boolean);
      if (brandSlugs.length > 0) {
        where.brand = { slug: { in: brandSlugs } };
      }
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.sellingPrice = {};
      if (minPrice !== undefined && !Number.isNaN(minPrice)) {
        where.sellingPrice.gte = minPrice;
      }
      if (maxPrice !== undefined && !Number.isNaN(maxPrice)) {
        where.sellingPrice.lte = maxPrice;
      }
    }

    if (storageParam) {
      where.storage = { in: storageParam.split(",").map((s) => s.trim()) };
    }
    if (ramParam) {
      where.ram = { in: ramParam.split(",").map((r) => r.trim()) };
    }
    if (minBattery !== undefined && !Number.isNaN(minBattery)) {
      where.batteryHealth = { gte: minBattery };
    }
    if (conditionParam) {
      where.conditionGrade = { in: conditionParam.split(",").map((c) => c.trim()) };
    }
    if (colorParam) {
      where.color = { in: colorParam.split(",").map((c) => c.trim()) };
    }
    if (osParam) {
      where.os = { in: osParam.split(",").map((o) => o.trim()) };
    }
    if (networkParam) {
      where.networkType = { in: networkParam.split(",").map((n) => n.trim()) };
    }
    if (minWarranty !== undefined && !Number.isNaN(minWarranty)) {
      where.warrantyMonths = { gte: minWarranty };
    }
    if (availability === "in_stock") {
      where.units = { some: { status: InventoryStatus.AVAILABLE } };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
      { isFeatured: "desc" },
      { salesCount: "desc" },
      { createdAt: "desc" },
    ];
    if (sort === "price_asc") orderBy = [{ sellingPrice: "asc" }];
    else if (sort === "price_desc") orderBy = [{ sellingPrice: "desc" }];
    else if (sort === "newest") orderBy = [{ createdAt: "desc" }];
    else if (sort === "best_selling") orderBy = [{ salesCount: "desc" }];
    else if (sort === "rating") orderBy = [{ ratingAvg: "desc" }, { reviewCount: "desc" }];

    const allMatching = await prisma.product.findMany({
      where,
      orderBy,
      select: {
        id: true,
        slug: true,
        sku: true,
        title: true,
        modelName: true,
        ram: true,
        storage: true,
        color: true,
        networkType: true,
        os: true,
        mrp: true,
        sellingPrice: true,
        promoPrice: true,
        conditionGrade: true,
        batteryHealth: true,
        warrantyMonths: true,
        isVerified: true,
        status: true,
        isFeatured: true,
        isTrending: true,
        isBestSeller: true,
        isSampleData: true,
        salesCount: true,
        ratingAvg: true,
        reviewCount: true,
        createdAt: true,
        brand: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 2,
          select: { id: true, url: true, altText: true, angle: true, isPrimary: true },
        },
      },
    });

    // If sorting by biggest discount, sort in JS cleanly
    let sorted = allMatching;
    if (sort === "discount") {
      sorted = [...allMatching].sort((a, b) => {
        const da = calcDiscountPercent(a.mrp, a.promoPrice ?? a.sellingPrice);
        const db = calcDiscountPercent(b.mrp, b.promoPrice ?? b.sellingPrice);
        return db - da;
      });
    }

    const total = sorted.length;
    const paginated = sorted.slice((page - 1) * limit, page * limit);
    const stockMap = await getAvailableCountMap(paginated.map((p) => p.id));

    const products = paginated.map((p) => ({
      ...p,
      availableStock: stockMap.get(p.id) ?? 0,
      discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
    }));

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { error: "Failed to fetch products." },
      { status: 500 }
    );
  }
}
