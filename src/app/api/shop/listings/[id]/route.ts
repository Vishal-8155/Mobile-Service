import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireShopApi } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopSellerFilter,
} from "@/backend/lib/company-shop";
import { listingSchema } from "@/backend/lib/listing-validation";

const statusSchema = z.object({
  status: z.enum(["PUBLISHED", "ARCHIVED"]),
});

async function findScopedProduct(productId: string) {
  const companyShop = await ensureCompanyShopUser();
  return prisma.product.findFirst({
    where: {
      id: productId,
      ...getCompanyShopSellerFilter(companyShop.id),
    },
    include: {
      brand: true,
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await findScopedProduct(id);
  if (!product) {
    return NextResponse.json({ error: "Company Shop listing not found" }, { status: 404 });
  }

  return NextResponse.json({ product });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await findScopedProduct(id);
  if (!product) {
    return NextResponse.json({ error: "Company Shop listing not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body && typeof body === "object" && "title" in body) {
    if (product.status === "RESERVED" || product.status === "SOLD") {
      return NextResponse.json(
        { error: "Cannot edit a listing that is already RESERVED or SOLD." },
        { status: 409 }
      );
    }

    const parsedEdit = listingSchema.safeParse(body);
    if (!parsedEdit.success) {
      return NextResponse.json(
        { error: parsedEdit.error.issues[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }

    const data = parsedEdit.data;
    const duplicateModel = await prisma.product.findFirst({
      where: {
        id: { not: product.id },
        modelName: { equals: data.modelName, mode: "insensitive" },
        status: { in: ["PENDING_VERIFICATION", "PUBLISHED", "RESERVED"] },
      },
      select: { id: true },
    });
    if (duplicateModel) {
      return NextResponse.json(
        {
          error: `Model number "${data.modelName}" is already used by another active listing.`,
        },
        { status: 409 }
      );
    }

    const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
    if (!brand) {
      return NextResponse.json({ error: "Selected brand not found" }, { status: 404 });
    }

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        brandId: brand.id,
        title: data.title,
        modelName: data.modelName,
        ram: data.ram,
        storage: data.storage,
        networkType: data.networkType,
        usageDuration: data.usageDuration,
        hasBilling: data.hasBilling,
        billNumber: data.hasBilling ? data.billNumber || null : null,
        billingPhoto: data.hasBilling ? data.billingPhoto || null : null,
        price: data.price,
        condition: data.condition,
        description: data.description,
        specifications: data.specifications || null,
        videos: data.videos,
        images: {
          deleteMany: {},
          create: data.images.map((url, idx) => ({ url, sortOrder: idx })),
        },
      },
      include: {
        brand: true,
        images: { orderBy: { sortOrder: "asc" } },
      },
    });

    revalidatePath("/");
    revalidatePath("/mobiles");
    revalidatePath(`/mobiles/${updated.slug}`);
    revalidatePath("/shop");
    revalidatePath("/shop/listings");

    return NextResponse.json({ product: updated });
  }

  const parsedStatus = statusSchema.safeParse(body);
  if (!parsedStatus.success) {
    return NextResponse.json(
      { error: parsedStatus.error.issues[0]?.message || "Invalid status" },
      { status: 400 }
    );
  }

  if (product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      { error: "Cannot change status of a RESERVED or SOLD listing." },
      { status: 409 }
    );
  }

  const updated = await prisma.product.update({
    where: { id: product.id },
    data: { status: parsedStatus.data.status },
  });

  revalidatePath("/");
  revalidatePath("/mobiles");
  revalidatePath("/shop");
  revalidatePath("/shop/listings");

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await findScopedProduct(id);
  if (!product) {
    return NextResponse.json({ error: "Company Shop listing not found" }, { status: 404 });
  }

  const existingOrder = await prisma.order.findFirst({
    where: { productId: product.id },
    select: { id: true },
  });

  if (existingOrder || product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      {
        error:
          "Cannot delete a listing that has orders or is RESERVED/SOLD. Archive it instead.",
      },
      { status: 409 }
    );
  }

  await prisma.product.delete({ where: { id: product.id } });

  revalidatePath("/");
  revalidatePath("/mobiles");
  revalidatePath("/shop");
  revalidatePath("/shop/listings");

  return NextResponse.json({ ok: true });
}
