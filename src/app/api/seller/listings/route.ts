import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveUserApi } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { listingSchema } from "@/lib/listing-validation";

export async function POST(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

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

  const baseSlug = slugify(`${brand.name}-${data.title}-${data.storage}`);
  const suffix = crypto.randomBytes(3).toString("hex");
  const slug = `${baseSlug || "device"}-${suffix}`;

  const product = await prisma.product.create({
    data: {
      slug,
      sellerId: auth.user.id,
      brandId: brand.id,
      title: data.title,
      modelName: data.modelName,
      ram: data.ram,
      storage: data.storage,
      price: data.price,
      condition: data.condition,
      description: data.description,
      specifications: data.specifications || null,
      status: "PUBLISHED",
      images: {
        create: data.images.map((url, idx) => ({
          url,
          sortOrder: idx,
        })),
      },
    },
    select: { id: true, slug: true },
  });

  return NextResponse.json({ product }, { status: 201 });
}
