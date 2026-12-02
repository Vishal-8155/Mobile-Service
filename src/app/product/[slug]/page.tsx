import { Metadata } from "next";
import { notFound } from "next/navigation";
import { calcDiscountPercent } from "@/lib/format";
import { getBusinessSettings } from "@/lib/settings";
import { getCachedProductDetail } from "@/lib/storefront-cache";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import {
  ProductDetailClient,
  ProductDetailData,
} from "@/components/store/ProductDetailClient";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cached = await getCachedProductDetail(slug);
  if (!cached) return { title: "Smartphone Not Found" };
  const { product } = cached;

  const pageTitle =
    product.seoTitle ||
    `TRADe Mobiles — ${product.title} (${product.storage}, ${product.conditionGrade})`;

  return {
    title: {
      absolute: pageTitle,
    },
    description:
      product.seoDescription ||
      `Buy verified ${product.title} ${product.storage} in ${product.conditionGrade} condition for ₹${product.sellingPrice.toLocaleString("en-IN")}.`,
    openGraph: {
      title: pageTitle,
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
  const [cached, settings] = await Promise.all([
    getCachedProductDetail(slug),
    getBusinessSettings(),
  ]);

  if (!cached) {
    notFound();
  }

  const { product, relatedProducts } = cached;

  const detailData: ProductDetailData = {
    ...product,
    availableStock: product.units.length,
    discountPercent: calcDiscountPercent(
      product.mrp,
      product.promoPrice ?? product.sellingPrice
    ),
    unitSummaries: product.units,
    inspection: product.inspection
      ? {
          ...product.inspection,
          inspectedAt: product.inspection.inspectedAt
            ? new Date(product.inspection.inspectedAt).toISOString()
            : null,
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
      createdAt: new Date(r.createdAt).toISOString(),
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
        product.units.length > 0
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
