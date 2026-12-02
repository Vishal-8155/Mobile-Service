import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { InventoryStatus, ProductStatus, ReviewStatus } from "@prisma/client";
import { calcDiscountPercent } from "@/lib/format";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug },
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
        processor: true,
        displaySize: true,
        cameraSpecs: true,
        mrp: true,
        sellingPrice: true,
        promoPrice: true,
        taxRate: true,
        conditionGrade: true,
        batteryHealth: true,
        warrantyMonths: true,
        warrantySummary: true,
        returnDays: true,
        returnEligible: true,
        accessoriesIncluded: true,
        description: true,
        isVerified: true,
        status: true,
        isFeatured: true,
        isTrending: true,
        isBestSeller: true,
        isSampleData: true,
        seoTitle: true,
        seoDescription: true,
        salesCount: true,
        ratingAvg: true,
        reviewCount: true,
        createdAt: true,
        brand: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          select: { id: true, url: true, altText: true, angle: true, isPrimary: true },
        },
        inspection: {
          select: {
            inspectorName: true,
            inspectedAt: true,
            displayCondition: true,
            bodyCondition: true,
            backPanelCondition: true,
            cameraCondition: true,
            speakerMicCondition: true,
            chargingPortCondition: true,
            biometricCondition: true,
            networkCondition: true,
            functionalTests: true,
            scratchesDents: true,
            repairedComponents: true,
            replacedComponents: true,
            knownDefects: true,
            repairHistory: true,
            notes: true,
          },
        },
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
            repliedAt: true,
            createdAt: true,
            customer: { select: { name: true } },
          },
        },
      },
    });

    if (!product || product.status === ProductStatus.DRAFT || product.status === ProductStatus.ARCHIVED) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const availableStock = await prisma.inventoryUnit.count({
      where: { productId: product.id, status: InventoryStatus.AVAILABLE },
    });

    // Public-safe list of unit battery health / condition notes (never expose IMEI/serial/purchasePrice!)
    const unitSummaries = await prisma.inventoryUnit.findMany({
      where: { productId: product.id, status: InventoryStatus.AVAILABLE },
      select: {
        id: true,
        unitCode: true,
        batteryHealth: true,
        conditionNotes: true,
      },
      take: 10,
    });

    return NextResponse.json({
      product: {
        ...product,
        availableStock,
        unitSummaries,
        discountPercent: calcDiscountPercent(
          product.mrp,
          product.promoPrice ?? product.sellingPrice
        ),
      },
    });
  } catch (err) {
    console.error("GET /api/products/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to load product details" },
      { status: 500 }
    );
  }
}
