import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { InventoryStatus, MovementType } from "@prisma/client";
import { generateCode } from "@/lib/format";
import { syncProductStockStatus } from "@/lib/inventory";
import { logActivity } from "@/lib/activity";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_INVENTORY);
  if (errorResponse || !user) return errorResponse!;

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

  const statusParam = req.nextUrl.searchParams.get("status");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {};
  if (statusParam && statusParam !== "ALL") {
    where.status = statusParam as InventoryStatus;
  }
  if (q) {
    where.OR = [
      { unitCode: { contains: q, mode: "insensitive" } },
      ...(canSeeImei ? [{ imei: { contains: q, mode: "insensitive" } }] : []),
      { product: { title: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [units, movements, statusCounts] = await Promise.all([
    prisma.inventoryUnit.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            title: true,
            sku: true,
            sellingPrice: true,
            brand: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.stockMovement.findMany({
      take: 40,
      orderBy: { createdAt: "desc" },
      include: {
        unit: { select: { unitCode: true } },
        product: { select: { title: true } },
        performedBy: { select: { name: true } },
      },
    }),
    prisma.inventoryUnit.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  return NextResponse.json({
    units: units.map((u) => ({
      ...u,
      imei: canSeeImei ? u.imei : "RESTRICTED",
      serialNumber: canSeeImei ? u.serialNumber : "RESTRICTED",
      purchasePrice: canSeePurchase ? u.purchasePrice : undefined,
    })),
    movements,
    counts: statusCounts.reduce<Record<string, number>>((acc, s) => {
      acc[s.status] = s._count._all;
      return acc;
    }, {}),
  });
}

const addUnitSchema = z.object({
  productId: z.string().min(1),
  imei: z.string().min(8, "IMEI must be at least 8 characters").max(25),
  serialNumber: z.string().optional().nullable(),
  batteryHealth: z.number().int().min(1).max(100).optional().nullable(),
  purchasePrice: z.number().int().min(0).default(0),
  supplierName: z.string().optional().nullable(),
  supplierContact: z.string().optional().nullable(),
  conditionNotes: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_INVENTORY);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = addUnitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid unit data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const dup = await prisma.inventoryUnit.findUnique({
    where: { imei: d.imei.trim() },
  });
  if (dup) {
    return NextResponse.json(
      { error: `Duplicate IMEI blocked: ${d.imei} already exists on unit ${dup.unitCode}.` },
      { status: 409 }
    );
  }

  const unit = await prisma.$transaction(async (tx) => {
    const created = await tx.inventoryUnit.create({
      data: {
        unitCode: generateCode("UNIT"),
        productId: d.productId,
        imei: d.imei.trim(),
        serialNumber: d.serialNumber || null,
        batteryHealth: d.batteryHealth || null,
        purchasePrice: d.purchasePrice,
        supplierName: d.supplierName || null,
        supplierContact: d.supplierContact || null,
        conditionNotes: d.conditionNotes || null,
        status: InventoryStatus.AVAILABLE,
      },
    });
    await tx.stockMovement.create({
      data: {
        unitId: created.id,
        productId: d.productId,
        type: MovementType.INBOUND,
        newStatus: InventoryStatus.AVAILABLE,
        reason: "Unit added to inventory",
        performedById: user.id,
      },
    });
    return created;
  });

  await syncProductStockStatus(d.productId);
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "INVENTORY_UNIT_ADDED",
    entityType: "INVENTORY_UNIT",
    entityId: unit.id,
    summary: `Added inventory unit ${unit.unitCode}`,
  });

  invalidateCatalogCache();
  return NextResponse.json({ unit }, { status: 201 });
}

const patchUnitSchema = z.object({
  unitId: z.string().min(1),
  status: z.enum(["AVAILABLE", "RESERVED", "SOLD", "DAMAGED", "RETURNED"]),
  reason: z.string().min(2).max(200),
});

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_INVENTORY);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = patchUnitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid adjustment payload" }, { status: 400 });
  }

  const existing = await prisma.inventoryUnit.findUnique({
    where: { id: parsed.data.unitId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Inventory unit not found" }, { status: 404 });
  }

  const nextStatus = parsed.data.status as InventoryStatus;
  const movementType =
    nextStatus === InventoryStatus.DAMAGED
      ? MovementType.DAMAGED
      : nextStatus === InventoryStatus.RETURNED
      ? MovementType.RETURNED
      : nextStatus === InventoryStatus.SOLD
      ? MovementType.SOLD
      : MovementType.ADJUSTMENT;

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.inventoryUnit.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        ...(nextStatus === InventoryStatus.SOLD ? { soldAt: new Date() } : {}),
        ...(nextStatus === InventoryStatus.AVAILABLE
          ? { reservedUntil: null, reservedBySession: null }
          : {}),
      },
    });
    await tx.stockMovement.create({
      data: {
        unitId: existing.id,
        productId: existing.productId,
        type: movementType,
        previousStatus: existing.status,
        newStatus: nextStatus,
        reason: parsed.data.reason,
        performedById: user.id,
      },
    });
    return u;
  });

  await syncProductStockStatus(existing.productId);
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "INVENTORY_ADJUSTED",
    entityType: "INVENTORY_UNIT",
    entityId: existing.id,
    summary: `Changed ${existing.unitCode} status ${existing.status} → ${nextStatus} (${parsed.data.reason})`,
    previousValue: { status: existing.status },
    newValue: { status: nextStatus },
  });

  invalidateCatalogCache();
  return NextResponse.json({ unit: updated });
}
