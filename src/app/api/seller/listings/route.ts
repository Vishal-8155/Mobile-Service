import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ProductCondition } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireActiveUserApi } from "@/lib/auth";
import { slugify } from "@/lib/format";

const createListingSchema = z.object({
  brandId: z.string().min(1, "Brand is required"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  modelName: z.string().trim().min(1, "Model name is required").max(100),
  ram: z.string().trim().min(1, "RAM is required").max(30),
  storage: z.string().trim().min(1, "Storage is required").max(30),
  price: z.coerce.number().int().min(100, "Price must be at least ₹100"),
  condition: z.nativeEnum(ProductCondition),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(3000),
  specifications: z.string().trim().max(3000).optional().nullable(),
  images: z
    .array(z.string().trim().min(1))
    .min(1, "At least 1 image is required")
    .max(10, "Maximum 10 images allowed"),
});

export async function POST(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createListingSchema.safeParse(body);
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
