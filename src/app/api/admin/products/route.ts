import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminUser, requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { ImageAngle, InventoryStatus, MovementType, ProductStatus } from "@prisma/client";
import { generateCode, slugify } from "@/lib/format";
import { logActivity } from "@/lib/activity";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

const getCachedAdminProductsData = unstable_cache(
  async (statusParam: string, q: string, canSeePurchase: boolean) => {
    const where: Record<string, unknown> = {};
    if (statusParam && statusParam !== "ALL") {
      where.status = statusParam as ProductStatus;
    }
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { modelName: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [products, brands, categories] = await Promise.all([
      prisma.product.findMany({
        where,
        select: {
          id: true,
          slug: true,
          sku: true,
          title: true,
          ram: true,
          storage: true,
          color: true,
          sellingPrice: true,
          promoPrice: true,
          purchasePrice: canSeePurchase,
          conditionGrade: true,
          status: true,
          brand: { select: { id: true, name: true, slug: true } },
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            take: 1,
            select: { url: true },
          },
          units: {
            select: { status: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    return {
      products: products.map((p) => {
        const availableUnits = p.units.filter((u) => u.status === InventoryStatus.AVAILABLE).length;
        return {
          ...p,
          purchasePrice: canSeePurchase ? p.purchasePrice : undefined,
          availableUnits,
          totalUnits: p.units.length,
        };
      }),
      brands,
      categories,
    };
  },
  ["admin-products-list-v1"],
  { revalidate: 20, tags: ["admin-data", "catalog"] }
);

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) return errorResponse!;

  const canSeeProducts =
    hasPermission(user.permissions, user.accountType, PERMISSIONS.MANAGE_PRODUCTS) ||
    hasPermission(user.permissions, user.accountType, PERMISSIONS.ADD_PRODUCTS) ||
    hasPermission(user.permissions, user.accountType, PERMISSIONS.EDIT_PRODUCTS) ||
    hasPermission(user.permissions, user.accountType, PERMISSIONS.MANAGE_ENQUIRIES) ||
    hasPermission(user.permissions, user.accountType, PERMISSIONS.VIEW_ORDERS);

  if (!canSeeProducts) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const canSeePurchase = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_PURCHASE_PRICES
  );

  const sp = req.nextUrl.searchParams;
  const statusParam = sp.get("status") || "ALL";
  const q = sp.get("q")?.trim() || "";

  const data = await getCachedAdminProductsData(statusParam, q, canSeePurchase);
  return NextResponse.json(data);
}

const createProductSchema = z.object({
  title: z.string().min(3).max(160),
  modelName: z.string().min(2).max(120),
  brandId: z.string().min(1),
  categoryId: z.string().optional().nullable(),
  sku: z.string().min(2).max(60).optional(),
  ram: z.string().min(1).max(30),
  storage: z.string().min(1).max(30),
  color: z.string().min(1).max(40),
  networkType: z.string().default("5G"),
  os: z.string().default("Android"),
  processor: z.string().optional().nullable(),
  displaySize: z.string().optional().nullable(),
  cameraSpecs: z.string().optional().nullable(),
  purchasePrice: z.number().int().min(0).default(0),
  sellingPrice: z.number().int().min(100),
  mrp: z.number().int().min(100).optional().nullable(),
  promoPrice: z.number().int().min(100).optional().nullable(),
  taxRate: z.number().min(0).max(50).default(18),
  conditionGrade: z.string().min(1).max(40),
  batteryHealth: z.number().int().min(1).max(100).optional().nullable(),
  warrantyMonths: z.number().int().min(0).max(36).default(6),
  warrantySummary: z.string().optional().nullable(),
  returnDays: z.number().int().min(0).max(30).default(7),
  returnEligible: z.boolean().default(true),
  accessoriesIncluded: z.array(z.string()).default([]),
  description: z.string().min(10),
  isVerified: z.boolean().default(false),
  status: z.enum(["DRAFT", "PUBLISHED", "OUT_OF_STOCK", "ARCHIVED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  seoTitle: z.string().optional().nullable(),
  seoDescription: z.string().optional().nullable(),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        altText: z.string().optional(),
        angle: z.enum(["FRONT", "BACK", "SIDE", "SCREEN", "DEFECT", "OTHER"]).default("FRONT"),
        isPrimary: z.boolean().default(false),
      })
    )
    .default([]),
  inspection: z
    .object({
      inspectorName: z.string().optional(),
      displayCondition: z.string().default("Not inspected"),
      bodyCondition: z.string().default("Not inspected"),
      backPanelCondition: z.string().default("Not inspected"),
      cameraCondition: z.string().default("Not inspected"),
      speakerMicCondition: z.string().default("Not inspected"),
      chargingPortCondition: z.string().default("Not inspected"),
      biometricCondition: z.string().default("Not applicable"),
      networkCondition: z.string().default("Not inspected"),
      functionalTests: z.array(z.any()).default([]),
      scratchesDents: z.string().optional().nullable(),
      repairedComponents: z.string().optional().nullable(),
      replacedComponents: z.string().optional().nullable(),
      knownDefects: z.string().optional().nullable(),
      repairHistory: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    })
    .optional(),
  initialUnit: z
    .object({
      imei: z.string().min(8).max(25),
      serialNumber: z.string().optional().nullable(),
      unitCode: z.string().optional(),
      supplierName: z.string().optional().nullable(),
      supplierContact: z.string().optional().nullable(),
      conditionNotes: z.string().optional().nullable(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.ADD_PRODUCTS);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const baseSlug = slugify(`${d.title}-${d.storage}-${d.color}`);
    const uniqueSuffix = Math.floor(100 + Math.random() * 900);
    const existingSlug = await prisma.product.findUnique({ where: { slug: baseSlug } });
    const finalSlug = existingSlug ? `${baseSlug}-${uniqueSuffix}` : baseSlug;
    const finalSku = d.sku?.trim() || generateCode("SKU");

    if (d.initialUnit?.imei) {
      const dupImei = await prisma.inventoryUnit.findUnique({
        where: { imei: d.initialUnit.imei.trim() },
      });
      if (dupImei) {
        return NextResponse.json(
          { error: `IMEI ${d.initialUnit.imei} is already registered on another unit (${dupImei.unitCode}).` },
          { status: 409 }
        );
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          slug: finalSlug,
          sku: finalSku,
          title: d.title,
          modelName: d.modelName,
          brandId: d.brandId,
          categoryId: d.categoryId || null,
          ram: d.ram,
          storage: d.storage,
          color: d.color,
          networkType: d.networkType,
          os: d.os,
          processor: d.processor || null,
          displaySize: d.displaySize || null,
          cameraSpecs: d.cameraSpecs || null,
          purchasePrice: d.purchasePrice,
          sellingPrice: d.sellingPrice,
          mrp: d.mrp || null,
          promoPrice: d.promoPrice || null,
          taxRate: d.taxRate,
          conditionGrade: d.conditionGrade,
          batteryHealth: d.batteryHealth || null,
          warrantyMonths: d.warrantyMonths,
          warrantySummary: d.warrantySummary || null,
          returnDays: d.returnDays,
          returnEligible: d.returnEligible,
          accessoriesIncluded: d.accessoriesIncluded,
          description: d.description,
          isVerified: d.isVerified,
          status:
            d.status === "PUBLISHED" && !d.initialUnit
              ? ProductStatus.OUT_OF_STOCK
              : (d.status as ProductStatus),
          isFeatured: d.isFeatured,
          isTrending: d.isTrending,
          isBestSeller: d.isBestSeller,
          seoTitle: d.seoTitle || null,
          seoDescription: d.seoDescription || null,
        },
      });

      if (d.images.length > 0) {
        const hasPrimary = d.images.some((i) => i.isPrimary);
        await tx.productImage.createMany({
          data: d.images.map((img, idx) => ({
            productId: product.id,
            url: img.url,
            altText: img.altText || d.title,
            angle: img.angle as ImageAngle,
            isPrimary: hasPrimary ? img.isPrimary : idx === 0,
            sortOrder: idx,
          })),
        });
      }

      if (d.inspection) {
        await tx.deviceInspectionReport.create({
          data: {
            productId: product.id,
            inspectorName: d.inspection.inspectorName || user.name,
            displayCondition: d.inspection.displayCondition,
            bodyCondition: d.inspection.bodyCondition,
            backPanelCondition: d.inspection.backPanelCondition,
            cameraCondition: d.inspection.cameraCondition,
            speakerMicCondition: d.inspection.speakerMicCondition,
            chargingPortCondition: d.inspection.chargingPortCondition,
            biometricCondition: d.inspection.biometricCondition,
            networkCondition: d.inspection.networkCondition,
            functionalTests: d.inspection.functionalTests ?? [],
            scratchesDents: d.inspection.scratchesDents || null,
            repairedComponents: d.inspection.repairedComponents || null,
            replacedComponents: d.inspection.replacedComponents || null,
            knownDefects: d.inspection.knownDefects || null,
            repairHistory: d.inspection.repairHistory || null,
            notes: d.inspection.notes || null,
          },
        });
      }

      if (d.initialUnit) {
        const unit = await tx.inventoryUnit.create({
          data: {
            unitCode: d.initialUnit.unitCode?.trim() || generateCode("UNIT"),
            productId: product.id,
            imei: d.initialUnit.imei.trim(),
            serialNumber: d.initialUnit.serialNumber || null,
            status: InventoryStatus.AVAILABLE,
            batteryHealth: d.batteryHealth || null,
            purchasePrice: d.purchasePrice,
            supplierName: d.initialUnit.supplierName || null,
            supplierContact: d.initialUnit.supplierContact || null,
            conditionNotes: d.initialUnit.conditionNotes || null,
          },
        });

        await tx.stockMovement.create({
          data: {
            unitId: unit.id,
            productId: product.id,
            type: MovementType.INBOUND,
            newStatus: InventoryStatus.AVAILABLE,
            reason: "Initial inventory unit added on product creation",
            performedById: user.id,
          },
        });
      }

      return product;
    });

    await logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.roleDisplayName ?? user.accountType,
      action: "PRODUCT_CREATED",
      entityType: "PRODUCT",
      entityId: created.id,
      summary: `Created product "${created.title}" (${created.sku})`,
      newValue: { status: created.status, sellingPrice: created.sellingPrice },
    });

    invalidateCatalogCache();
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return NextResponse.json(
      { error: "Failed to create product." },
      { status: 500 }
    );
  }
}
