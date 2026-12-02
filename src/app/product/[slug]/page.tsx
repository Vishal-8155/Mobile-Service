import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { InventoryStatus, ProductStatus, ReviewStatus } from "@prisma/client";
import { calcDiscountPercent } from "@/lib/format";
import { getAvailableCountMap } from "@/lib/inventory";
import { getBusinessSettings } from "@/lib/settings";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import {
  ProductDetailClient,
  ProductDetailData,
} from "@/components/store/ProductDetailClient";
import { ProductCardData } from "@/components/store/ProductCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    select: {
      title: true,
      storage: true,
      conditionGrade: true,
      sellingPrice: true,
      seoTitle: true,
      seoDescription: true,
      images: { take: 1, select: { url: true } },
    },
  });

  if (!product) return { title: "Smartphone Not Found" };

  return {
    title: product.seoTitle || `${product.title} (${product.storage}, ${product.conditionGrade})`,
    description:
      product.seoDescription ||
      `Buy verified ${product.title} ${product.storage} in ${product.conditionGrade} condition for ₹${product.sellingPrice.toLocaleString("en-IN")}.`,
    openGraph: {
      title: product.seoTitle || product.title,
      description: product.seoDescription || undefined,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    prisma.product.findUnique({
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
        brand: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          select: { id: true, url: true, altText: true, angle: true },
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
    }),
    getBusinessSettings(),
  ]);

  if (
    !product ||
    product.status === ProductStatus.DRAFT ||
    product.status === ProductStatus.ARCHIVED
  ) {
    notFound();
  }

  const [availableUnits, relatedRaw] = await Promise.all([
    prisma.inventoryUnit.findMany({
      where: { productId: product.id, status: InventoryStatus.AVAILABLE },
      select: {
        id: true,
        unitCode: true,
        batteryHealth: true,
        conditionNotes: true,
      },
      take: 10,
    }),
    prisma.product.findMany({
      where: {
        id: { not: product.id },
        status: ProductStatus.PUBLISHED,
        OR: [{ brandId: product.brandId }, { os: product.os }],
      },
      take: 4,
      select: {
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
        isSampleData: true,
        brand: { select: { name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
          select: { url: true, altText: true },
        },
      },
    }),
  ]);

  const relatedStock = await getAvailableCountMap(relatedRaw.map((r) => r.id));
  const relatedProducts: ProductCardData[] = relatedRaw.map((p) => ({
    ...p,
    availableStock: relatedStock.get(p.id) ?? 0,
    discountPercent: calcDiscountPercent(p.mrp, p.promoPrice ?? p.sellingPrice),
  }));

  const detailData: ProductDetailData = {
    ...product,
    availableStock: availableUnits.length,
    discountPercent: calcDiscountPercent(
      product.mrp,
      product.promoPrice ?? product.sellingPrice
    ),
    unitSummaries: availableUnits,
    inspection: product.inspection
      ? {
          ...product.inspection,
          inspectedAt: product.inspection.inspectedAt?.toISOString() ?? null,
          functionalTests: Array.isArray(product.inspection.functionalTests)
            ? (product.inspection.functionalTests as Array<{
                check: string;
                status: string;
                notes?: string;
              }>)
            : [],
        }
      : null,
    reviews: product.reviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    sku: product.sku,
    brand: { "@type": "Brand", name: product.brand.name },
    description: product.description,
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: product.promoPrice ?? product.sellingPrice,
      availability:
        availableUnits.length > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar
        businessName={settings.businessName}
        announcementText={settings.announcementText}
        announcementActive={settings.announcementActive}
      />
      <main className="flex-1">
        <ProductDetailClient
          product={detailData}
          relatedProducts={relatedProducts}
          whatsappNumber={settings.whatsappNumber}
          warrantyPolicyText={settings.warrantyPolicyText}
          returnPolicyText={settings.returnPolicyText}
        />
      </main>
      <Footer
        businessName={settings.businessName}
        tagline={settings.tagline}
        contactPhone={settings.contactPhone}
        whatsappNumber={settings.whatsappNumber}
        supportEmail={settings.supportEmail}
        address={settings.address}
        city={settings.city}
        state={settings.state}
        pincode={settings.pincode}
      />
    </div>
  );
}
