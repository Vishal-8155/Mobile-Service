import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { AdminShell } from "@/frontend/components/admin/AdminShell";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Edit Inventory Listing",
};

export default async function AdminEditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [admin, { id }] = await Promise.all([requireAdminPage(), params]);

  const [product, brands] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: { images: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <AdminShell user={admin} activePath="/admin/listings">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <Link
            href="/admin/listings"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Listings
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
            Edit Inventory Listing
          </h1>
          <p className="text-sm text-zinc-500">
            Update specifications, pricing, or photos for {product.title}.
          </p>
        </div>

        <SellForm
          brands={brands}
          mode="admin"
          initialListing={{
            id: product.id,
            brandId: product.brandId,
            title: product.title,
            modelName: product.modelName,
            ram: product.ram,
            storage: product.storage,
            networkType:
              product.networkType === "3G"
                ? "3G"
                : product.networkType === "4G"
                  ? "4G"
                  : "5G",
            price: product.price,
            condition: product.condition,
            description: product.description,
            specifications: product.specifications || "",
            images: product.images.map((img) => img.url),
            videos: product.videos,
          }}
        />
      </div>
    </AdminShell>
  );
}
