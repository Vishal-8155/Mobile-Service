import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { ProductStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const staticRoutes = [
    "",
    "/mobiles",
    "/search",
    "/track-order",
    "/contact",
    "/about",
    "/warranty-policy",
    "/return-policy",
    "/privacy-policy",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  try {
    const [products, brands] = await Promise.all([
      prisma.product.findMany({
        where: { status: ProductStatus.PUBLISHED },
        select: { slug: true, updatedAt: true },
      }),
      prisma.brand.findMany({ select: { slug: true } }),
    ]);

    const brandRoutes = brands.map((b) => ({
      url: `${baseUrl}/brand/${b.slug}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

    const productRoutes = products.map((p) => ({
      url: `${baseUrl}/product/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.9,
    }));

    return [...staticRoutes, ...brandRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
