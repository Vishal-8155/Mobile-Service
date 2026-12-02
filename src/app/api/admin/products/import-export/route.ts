import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { generateCode, slugify } from "@/lib/format";
import { InventoryStatus, MovementType, ProductStatus } from "@prisma/client";
import { logActivity } from "@/lib/activity";

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS);
  if (errorResponse || !user) return errorResponse!;

  const canSeePurchase = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_PURCHASE_PRICES
  );

  const products = await prisma.product.findMany({
    include: {
      brand: true,
      units: { where: { status: InventoryStatus.AVAILABLE } },
    },
    orderBy: { createdAt: "desc" },
  });

  const headers = [
    "SKU",
    "Title",
    "Brand",
    "Model",
    "RAM",
    "Storage",
    "Color",
    "OS",
    "Network",
    "Condition",
    "BatteryHealth",
    "SellingPrice",
    "MRP",
    ...(canSeePurchase ? ["PurchasePrice"] : []),
    "WarrantyMonths",
    "Status",
    "AvailableStock",
  ];

  const rows = products.map((p) => [
    p.sku,
    p.title,
    p.brand.name,
    p.modelName,
    p.ram,
    p.storage,
    p.color,
    p.os,
    p.networkType,
    p.conditionGrade,
    p.batteryHealth ?? "",
    p.sellingPrice,
    p.mrp ?? "",
    ...(canSeePurchase ? [p.purchasePrice] : []),
    p.warrantyMonths,
    p.status,
    p.units.length,
  ]);

  const csv = [headers, ...rows]
    .map((r) => r.map(escapeCsv).join(","))
    .join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vericell-products-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.ADD_PRODUCTS);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const rows = body.rows as Array<Record<string, string>>;
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "No CSV rows provided" }, { status: 400 });
    }

    let createdCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        const brandName = (r.Brand || r.brand || "Apple").trim();
        const brandSlug = slugify(brandName);
        const brand = await prisma.brand.upsert({
          where: { slug: brandSlug },
          update: {},
          create: { name: brandName, slug: brandSlug },
        });

        const title = (r.Title || r.title || "").trim();
        const sellingPrice = Number(r.SellingPrice || r.sellingPrice || 0);
        if (!title || !sellingPrice) {
          errors.push(`Row ${i + 1}: Missing title or selling price`);
          continue;
        }

        const storage = (r.Storage || r.storage || "128GB").trim();
        const color = (r.Color || r.color || "Black").trim();
        const slug = slugify(`${title}-${storage}-${color}-${Date.now().toString().slice(-4)}-${i}`);

        const product = await prisma.product.create({
          data: {
            slug,
            sku: (r.SKU || r.sku || generateCode("SKU")).trim(),
            title,
            modelName: (r.Model || r.modelName || title).trim(),
            brandId: brand.id,
            ram: (r.RAM || r.ram || "8GB").trim(),
            storage,
            color,
            os: (r.OS || r.os || (brandName.toLowerCase() === "apple" ? "iOS" : "Android")).trim(),
            networkType: (r.Network || r.networkType || "5G").trim(),
            conditionGrade: (r.Condition || r.conditionGrade || "Excellent").trim(),
            batteryHealth: r.BatteryHealth ? Number(r.BatteryHealth) : 88,
            sellingPrice,
            mrp: r.MRP ? Number(r.MRP) : Math.round(sellingPrice * 1.35),
            purchasePrice: r.PurchasePrice ? Number(r.PurchasePrice) : Math.round(sellingPrice * 0.75),
            warrantyMonths: r.WarrantyMonths ? Number(r.WarrantyMonths) : 6,
            description: r.Description || `${title} in ${r.Condition || "Excellent"} condition.`,
            status: ProductStatus.DRAFT,
            isVerified: false,
          },
        });

        if (r.IMEI || r.imei) {
          const imei = (r.IMEI || r.imei).trim();
          const exists = await prisma.inventoryUnit.findUnique({ where: { imei } });
          if (!exists) {
            const unit = await prisma.inventoryUnit.create({
              data: {
                unitCode: generateCode("UNIT"),
                productId: product.id,
                imei,
                status: InventoryStatus.AVAILABLE,
                batteryHealth: product.batteryHealth,
                purchasePrice: product.purchasePrice,
              },
            });
            await txMovement(unit.id, product.id, user.id);
          }
        }
        createdCount++;
      } catch (rowErr) {
        errors.push(`Row ${i + 1}: ${rowErr instanceof Error ? rowErr.message : "Import error"}`);
      }
    }

    await logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.roleDisplayName ?? user.accountType,
      action: "PRODUCTS_BULK_IMPORTED",
      entityType: "PRODUCT",
      summary: `Bulk imported ${createdCount} products via CSV`,
    });

    return NextResponse.json({ createdCount, errors });
  } catch (err) {
    console.error("CSV import error:", err);
    return NextResponse.json({ error: "Bulk import failed" }, { status: 500 });
  }
}

async function txMovement(unitId: string, productId: string, userId: string) {
  await prisma.stockMovement.create({
    data: {
      unitId,
      productId,
      type: MovementType.INBOUND,
      newStatus: InventoryStatus.AVAILABLE,
      reason: "CSV bulk import",
      performedById: userId,
    },
  });
}
