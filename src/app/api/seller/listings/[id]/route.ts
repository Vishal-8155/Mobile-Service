import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { isAdminRole, requireActiveUserApi } from "@/backend/lib/auth";
import { listingSchema } from "@/backend/lib/listing-validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({ where: { id } });

  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  if (product.sellerId !== auth.user.id && !isAdminRole(auth.user.accountType)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (product.status !== "PUBLISHED") {
    return NextResponse.json(
      { error: `Cannot edit a listing that is ${product.status}` },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = listingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
  if (!brand) {
    return NextResponse.json({ error: "Selected brand not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.productImage.deleteMany({ where: { productId: product.id } });
    return tx.product.update({
      where: { id: product.id },
      data: {
        brandId: brand.id,
        title: data.title,
        modelName: data.modelName,
        ram: data.ram,
        storage: data.storage,
        price: data.price,
        condition: data.condition,
        description: data.description,
        specifications: data.specifications || null,
        videos: data.videos,
        images: {
          create: data.images.map((url, idx) => ({
            url,
            sortOrder: idx,
          })),
        },
      },
      select: { id: true, slug: true },
    });
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({ where: { id } });

  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  if (product.sellerId !== auth.user.id && !isAdminRole(auth.user.accountType)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      { error: `Cannot remove a listing that is ${product.status}` },
      { status: 409 }
    );
  }

  await prisma.product.update({
    where: { id: product.id },
    data: { status: "ARCHIVED" },
  });

  return NextResponse.json({ ok: true });
}
