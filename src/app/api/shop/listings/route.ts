import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/backend/lib/prisma";
import { requireShopApi } from "@/backend/lib/auth";
import {
  ensureCompanyShopUser,
  getCompanyShopOrderFilter,
  getCompanyShopSellerFilter,
} from "@/backend/lib/company-shop";
import { slugify } from "@/backend/lib/format";
import { listingSchema } from "@/backend/lib/listing-validation";

export async function GET() {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const companyShop = await ensureCompanyShopUser();

  const [products, orders] = await Promise.all([
    prisma.product.findMany({
      where: getCompanyShopSellerFilter(companyShop.id),
      include: {
        brand: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      where: getCompanyShopOrderFilter(companyShop.id),
      include: {
        product: {
          select: {
            id: true,
            title: true,
            modelName: true,
            ram: true,
            storage: true,
            price: true,
            images: { orderBy: { sortOrder: "asc" }, take: 1 },
          },
        },
        buyer: {
          select: {
            id: true,
            name: true,
            shopName: true,
            phone: true,
            address: true,
          },
        },
        deliveryPartner: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    companyShop,
    products,
    orders,
  });
}

export async function POST(req: Request) {
  const auth = await requireShopApi();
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

  const duplicateModel = await prisma.product.findFirst({
    where: {
      modelName: { equals: data.modelName, mode: "insensitive" },
      status: { in: ["PENDING_VERIFICATION", "PUBLISHED", "RESERVED"] },
    },
    select: { id: true },
  });
  if (duplicateModel) {
    return NextResponse.json(
      {
        error: `Model number "${data.modelName}" is already used by an active listing.`,
      },
      { status: 409 }
    );
  }

  const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
  if (!brand) {
    return NextResponse.json({ error: "Selected brand not found" }, { status: 404 });
  }

  const companyShop = await ensureCompanyShopUser();

  const baseSlug = slugify(`${brand.name}-${data.title}-${data.storage}`);
  const suffix = crypto.randomBytes(3).toString("hex");
  const slug = `${baseSlug || "device"}-${suffix}`;

  const buyingDate = data.buyingDate ? new Date(data.buyingDate) : null;
  const manufacturingDate = data.manufacturingDate
    ? new Date(data.manufacturingDate)
    : null;

  const product = await prisma.product.create({
    data: {
      slug,
      sellerId: companyShop.id,
      brandId: brand.id,
      title: data.title,
      modelName: data.modelName,
      ram: data.ram,
      storage: data.storage,
      networkType: data.networkType,
      usageDuration: data.usageDuration,
      buyingDate: buyingDate && !Number.isNaN(buyingDate.getTime()) ? buyingDate : null,
      manufacturingDate:
        manufacturingDate && !Number.isNaN(manufacturingDate.getTime())
          ? manufacturingDate
          : null,
      hasBilling: data.hasBilling,
      billNumber: data.hasBilling ? data.billNumber || null : null,
      billingPhoto: data.hasBilling ? data.billingPhoto || null : null,
      price: data.price,
      condition: data.condition,
      description: data.description,
      specifications: data.specifications || null,
      status: "PUBLISHED",
      videos: data.videos,
      images: {
        create: data.images.map((url, idx) => ({
          url,
          sortOrder: idx,
        })),
      },
    },
    include: {
      brand: true,
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  revalidatePath("/");
  revalidatePath("/mobiles");
  revalidatePath("/shop");
  revalidatePath("/shop/listings");

  return NextResponse.json({ product }, { status: 201 });
}
