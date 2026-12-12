import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { isAdminRole, requireActivePageUser } from "@/backend/lib/auth";
import { AppHeader } from "@/frontend/components/AppHeader";
import { SellForm } from "@/frontend/components/SellForm";

export const metadata: Metadata = {
  title: "Edit Listing",
};

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActivePageUser();
  const { id } = await params;

  const [product, brands] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: { images: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.brand.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (
    !product ||
    product.status !== "PUBLISHED" ||
    (product.sellerId !== user.id && !isAdminRole(user.accountType))
  ) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        <div>
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Profile
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
            Edit Listing
          </h1>
          <p className="text-sm text-zinc-500">
            Update pricing, condition, description, or device photos.
          </p>
        </div>

        <SellForm
          brands={brands}
          initialListing={{
            id: product.id,
            brandId: product.brandId,
            title: product.title,
            modelName: product.modelName,
            ram: product.ram,
            storage: product.storage,
            price: product.price,
            condition: product.condition,
            description: product.description,
            specifications: product.specifications ?? "",
            images: product.images.map((img) => img.url),
            videos: product.videos,
          }}
        />
      </main>
    </div>
  );
}
