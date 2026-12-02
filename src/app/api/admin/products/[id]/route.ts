import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser, requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { ImageAngle, ProductStatus } from "@prisma/client";
import { logActivity } from "@/lib/activity";
import { generateCode, slugify } from "@/lib/format";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const canSeePurchase = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_PURCHASE_PRICES
  );
  const canSeeImei = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_IMEI
  );

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      brand: true,
      category: true,
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      inspection: true,
      units: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({
    product: {
      ...product,
      purchasePrice: canSeePurchase ? product.purchasePrice : undefined,
      units: product.units.map((u) => ({
        ...u,
        imei: canSeeImei ? u.imei : "RESTRICTED",
        serialNumber: canSeeImei ? u.serialNumber : "RESTRICTED",
        purchasePrice: canSeePurchase ? u.purchasePrice : undefined,
      })),
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.EDIT_PRODUCTS);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { images: true, inspection: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const body = await req.json();

  // Duplicate product action
  if (body.action === "DUPLICATE") {
    const dupSlug = slugify(`${existing.title}-copy-${Date.now().toString().slice(-4)}`);
    const copy = await prisma.product.create({
      data: {
        slug: dupSlug,
        sku: generateCode("SKU"),
        title: `${existing.title} (Copy)`,
        modelName: existing.modelName,
        brandId: existing.brandId,
        categoryId: existing.categoryId,
        ram: existing.ram,
        storage: existing.storage,
        color: existing.color,
        networkType: existing.networkType,
        os: existing.os,
        processor: existing.processor,
        displaySize: existing.displaySize,
        cameraSpecs: existing.cameraSpecs,
        mrp: existing.mrp,
        sellingPrice: existing.sellingPrice,
        promoPrice: existing.promoPrice,
        taxRate: existing.taxRate,
        purchasePrice: existing.purchasePrice,
        conditionGrade: existing.conditionGrade,
        batteryHealth: existing.batteryHealth,
        warrantyMonths: existing.warrantyMonths,
        warrantySummary: existing.warrantySummary,
        returnDays: existing.returnDays,
        returnEligible: existing.returnEligible,
        accessoriesIncluded: existing.accessoriesIncluded,
        description: existing.description,
        isVerified: false,
        status: ProductStatus.DRAFT,
        images: {
          create: existing.images.map((img, i) => ({
            url: img.url,
            altText: img.altText,
            angle: img.angle,
            isPrimary: img.isPrimary,
            sortOrder: i,
          })),
        },
      },
    });
    await logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.roleDisplayName ?? user.accountType,
      action: "PRODUCT_DUPLICATED",
      entityType: "PRODUCT",
      entityId: copy.id,
      summary: `Duplicated product "${existing.title}" to "${copy.title}"`,
    });
    invalidateCatalogCache();
    return NextResponse.json({ product: copy });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const prod = await tx.product.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.modelName !== undefined && { modelName: body.modelName }),
        ...(body.brandId !== undefined && { brandId: body.brandId }),
        ...(body.categoryId !== undefined && { categoryId: body.categoryId || null }),
        ...(body.ram !== undefined && { ram: body.ram }),
        ...(body.storage !== undefined && { storage: body.storage }),
        ...(body.color !== undefined && { color: body.color }),
        ...(body.networkType !== undefined && { networkType: body.networkType }),
        ...(body.os !== undefined && { os: body.os }),
        ...(body.processor !== undefined && { processor: body.processor }),
        ...(body.displaySize !== undefined && { displaySize: body.displaySize }),
        ...(body.cameraSpecs !== undefined && { cameraSpecs: body.cameraSpecs }),
        ...(body.mrp !== undefined && { mrp: body.mrp }),
        ...(body.sellingPrice !== undefined && { sellingPrice: Number(body.sellingPrice) }),
        ...(body.promoPrice !== undefined && { promoPrice: body.promoPrice }),
        ...(body.purchasePrice !== undefined && { purchasePrice: Number(body.purchasePrice) }),
        ...(body.taxRate !== undefined && { taxRate: Number(body.taxRate) }),
        ...(body.conditionGrade !== undefined && { conditionGrade: body.conditionGrade }),
        ...(body.batteryHealth !== undefined && { batteryHealth: body.batteryHealth }),
        ...(body.warrantyMonths !== undefined && { warrantyMonths: Number(body.warrantyMonths) }),
        ...(body.warrantySummary !== undefined && { warrantySummary: body.warrantySummary }),
        ...(body.returnDays !== undefined && { returnDays: Number(body.returnDays) }),
        ...(body.returnEligible !== undefined && { returnEligible: Boolean(body.returnEligible) }),
        ...(body.accessoriesIncluded !== undefined && { accessoriesIncluded: body.accessoriesIncluded }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.isVerified !== undefined && { isVerified: Boolean(body.isVerified) }),
        ...(body.status !== undefined && { status: body.status as ProductStatus }),
        ...(body.isFeatured !== undefined && { isFeatured: Boolean(body.isFeatured) }),
        ...(body.isTrending !== undefined && { isTrending: Boolean(body.isTrending) }),
        ...(body.isBestSeller !== undefined && { isBestSeller: Boolean(body.isBestSeller) }),
        ...(body.seoTitle !== undefined && { seoTitle: body.seoTitle }),
        ...(body.seoDescription !== undefined && { seoDescription: body.seoDescription }),
      },
    });

    if (Array.isArray(body.images)) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      if (body.images.length > 0) {
        const hasPrimary = body.images.some((i: { isPrimary?: boolean }) => i.isPrimary);
        await tx.productImage.createMany({
          data: body.images.map(
            (img: { url: string; altText?: string; angle?: string; isPrimary?: boolean }, idx: number) => ({
              productId: id,
              url: img.url,
              altText: img.altText || prod.title,
              angle: (img.angle || "FRONT") as ImageAngle,
              isPrimary: hasPrimary ? Boolean(img.isPrimary) : idx === 0,
              sortOrder: idx,
            })
          ),
        });
      }
    }

    if (body.inspection) {
      await tx.deviceInspectionReport.upsert({
        where: { productId: id },
        update: {
          inspectorName: body.inspection.inspectorName || user.name,
          displayCondition: body.inspection.displayCondition,
          bodyCondition: body.inspection.bodyCondition,
          backPanelCondition: body.inspection.backPanelCondition,
          cameraCondition: body.inspection.cameraCondition,
          speakerMicCondition: body.inspection.speakerMicCondition,
          chargingPortCondition: body.inspection.chargingPortCondition,
          biometricCondition: body.inspection.biometricCondition,
          networkCondition: body.inspection.networkCondition,
          functionalTests: body.inspection.functionalTests ?? [],
          scratchesDents: body.inspection.scratchesDents || null,
          repairedComponents: body.inspection.repairedComponents || null,
          replacedComponents: body.inspection.replacedComponents || null,
          knownDefects: body.inspection.knownDefects || null,
          repairHistory: body.inspection.repairHistory || null,
          notes: body.inspection.notes || null,
        },
        create: {
          productId: id,
          inspectorName: body.inspection.inspectorName || user.name,
          displayCondition: body.inspection.displayCondition || "Not inspected",
          bodyCondition: body.inspection.bodyCondition || "Not inspected",
          backPanelCondition: body.inspection.backPanelCondition || "Not inspected",
          cameraCondition: body.inspection.cameraCondition || "Not inspected",
          speakerMicCondition: body.inspection.speakerMicCondition || "Not inspected",
          chargingPortCondition: body.inspection.chargingPortCondition || "Not inspected",
          biometricCondition: body.inspection.biometricCondition || "Not applicable",
          networkCondition: body.inspection.networkCondition || "Not inspected",
          functionalTests: body.inspection.functionalTests ?? [],
          scratchesDents: body.inspection.scratchesDents || null,
          repairedComponents: body.inspection.repairedComponents || null,
          replacedComponents: body.inspection.replacedComponents || null,
          knownDefects: body.inspection.knownDefects || null,
          repairHistory: body.inspection.repairHistory || null,
          notes: body.inspection.notes || null,
        },
      });
    }

    return prod;
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "PRODUCT_UPDATED",
    entityType: "PRODUCT",
    entityId: id,
    summary: `Updated product "${updated.title}"`,
    previousValue: { status: existing.status, sellingPrice: existing.sellingPrice },
    newValue: { status: updated.status, sellingPrice: updated.sellingPrice },
  });

  invalidateCatalogCache();
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.DELETE_PRODUCTS);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const orderCount = await prisma.orderItem.count({ where: { productId: id } });
  if (orderCount > 0) {
    await prisma.product.update({
      where: { id },
      data: { status: ProductStatus.ARCHIVED },
    });
    invalidateCatalogCache();
    return NextResponse.json({
      archived: true,
      message: "Product has historical orders, so it was archived instead of permanently deleted.",
    });
  }

  await prisma.product.delete({ where: { id } });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "PRODUCT_DELETED",
    entityType: "PRODUCT",
    entityId: id,
    summary: `Deleted product "${existing.title}" (${existing.sku})`,
  });

  invalidateCatalogCache();
  return NextResponse.json({ deleted: true });
}
