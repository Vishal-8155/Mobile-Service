import { prisma } from "./prisma";
import { InventoryStatus, MovementType, ProductStatus } from "@prisma/client";
import { invalidateAdminCache } from "./admin-cache";
import { invalidateCatalogCache } from "./storefront-cache";

/**
 * Releases inventory units whose checkout reservation window has expired.
 */
export async function releaseExpiredReservations() {
  const now = new Date();
  const expiredUnits = await prisma.inventoryUnit.findMany({
    where: {
      status: InventoryStatus.RESERVED,
      reservedUntil: { lt: now },
    },
    select: { id: true, productId: true },
  });

  if (expiredUnits.length === 0) return 0;

  await prisma.$transaction(async (tx) => {
    for (const unit of expiredUnits) {
      const updated = await tx.inventoryUnit.updateMany({
        where: {
          id: unit.id,
          status: InventoryStatus.RESERVED,
          reservedUntil: { lt: now },
        },
        data: {
          status: InventoryStatus.AVAILABLE,
          reservedUntil: null,
          reservedBySession: null,
        },
      });
      if (updated.count > 0) {
        await tx.stockMovement.create({
          data: {
            unitId: unit.id,
            productId: unit.productId,
            type: MovementType.RELEASED,
            previousStatus: InventoryStatus.RESERVED,
            newStatus: InventoryStatus.AVAILABLE,
            reason: "Checkout reservation expired",
          },
        });
      }
    }
  });

  const productIds = Array.from(new Set(expiredUnits.map((u) => u.productId)));
  for (const pid of productIds) {
    await syncProductStockStatus(pid);
  }

  return expiredUnits.length;
}

/**
 * Syncs a product's PUBLISHED vs OUT_OF_STOCK status based on available inventory units.
 * Leaves DRAFT and ARCHIVED products untouched.
 */
export async function syncProductStockStatus(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true },
  });
  if (!product) return;
  if (product.status === ProductStatus.DRAFT || product.status === ProductStatus.ARCHIVED) {
    return;
  }

  const availableCount = await prisma.inventoryUnit.count({
    where: {
      productId,
      status: InventoryStatus.AVAILABLE,
    },
  });

  const nextStatus =
    availableCount > 0 ? ProductStatus.PUBLISHED : ProductStatus.OUT_OF_STOCK;

  if (product.status !== nextStatus) {
    await prisma.product.update({
      where: { id: productId },
      data: { status: nextStatus },
    });
  }

  invalidateAdminCache();
  invalidateCatalogCache();
}

export async function getAvailableCountMap(productIds: string[]) {
  if (productIds.length === 0) return new Map<string, number>();
  const rows = await prisma.inventoryUnit.groupBy({
    by: ["productId"],
    where: {
      productId: { in: productIds },
      status: InventoryStatus.AVAILABLE,
    },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) {
    map.set(r.productId, r._count._all);
  }
  return map;
}
