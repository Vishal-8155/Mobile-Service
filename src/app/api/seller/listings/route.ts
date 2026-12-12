import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/backend/lib/prisma";
import { requireDealerUnlockedApi, verifyPassword } from "@/backend/lib/auth";
import { slugify } from "@/backend/lib/format";
import { checkImeiBlacklist, getImeiLast4, hashImei } from "@/backend/lib/imei";
import { listingSchema } from "@/backend/lib/listing-validation";

export async function POST(req: Request) {
  const auth = await requireDealerUnlockedApi();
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

  // Verify Portal PIN if user has set one
  const dbUser = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { portalPinHash: true },
  });
  if (dbUser?.portalPinHash) {
    if (!data.portalPin || !(await verifyPassword(data.portalPin, dbUser.portalPinHash))) {
      return NextResponse.json(
        { error: "Valid Portal PIN is required to publish a listing" },
        { status: 403 }
      );
    }
  }

  // Enforce distinct model number across active listings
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
        error: `Model number "${data.modelName}" is already used by an active listing. Every mobile must have a different model number.`,
      },
      { status: 409 }
    );
  }

  const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
  if (!brand) {
    return NextResponse.json({ error: "Selected brand not found" }, { status: 404 });
  }

  const baseSlug = slugify(`${brand.name}-${data.title}-${data.storage}`);
  const suffix = crypto.randomBytes(3).toString("hex");
  const slug = `${baseSlug || "device"}-${suffix}`;

  const buyingDate = data.buyingDate ? new Date(data.buyingDate) : null;
  const manufacturingDate = data.manufacturingDate
    ? new Date(data.manufacturingDate)
    : null;

  let imeiHash: string | null = null;
  let imeiLast4: string | null = null;
  let imeiCheckStatus = "UNCHECKED";
  let imeiCheckProvider = "";
  let imeiCheckReference = "";

  if (data.imei) {
    imeiHash = hashImei(data.imei);
    imeiLast4 = getImeiLast4(data.imei);

    const existingActive = await prisma.product.findFirst({
      where: {
        imeiHash,
        status: { in: ["PENDING_VERIFICATION", "PUBLISHED", "RESERVED"] },
      },
      select: { id: true },
    });
    if (existingActive) {
      return NextResponse.json(
        { error: "A listing with this IMEI is already active on TRADe." },
        { status: 409 }
      );
    }

    const check = await checkImeiBlacklist(data.imei);
    if (check.status === "BLACKLISTED") {
      return NextResponse.json(
        { error: "This IMEI is flagged on the blacklist and cannot be listed." },
        { status: 400 }
      );
    }
    imeiCheckStatus = check.status;
    imeiCheckProvider = check.provider;
    imeiCheckReference = check.reference;
  }

  const product = await prisma.product.create({
    data: {
      slug,
      sellerId: auth.user.id,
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
      imeiHash,
      imeiLast4,
      imeiCheckStatus,
      price: data.price,
      condition: data.condition,
      description: data.description,
      specifications: data.specifications || null,
      status: "PENDING_VERIFICATION",
      videos: data.videos,
      images: {
        create: data.images.map((url, idx) => ({
          url,
          sortOrder: idx,
        })),
      },
    },
    select: { id: true, slug: true, status: true },
  });

  if (imeiHash && imeiLast4) {
    await prisma.imeiCheckLog.create({
      data: {
        productId: product.id,
        imeiHash,
        imeiLast4,
        status: imeiCheckStatus,
        provider: imeiCheckProvider,
        reference: imeiCheckReference,
        checkedBy: auth.user.id,
      },
    });
  }

  // Notify admins of new listing awaiting verification
  const admins = await prisma.user.findMany({
    where: { accountType: { in: ["OWNER", "SUPER_ADMIN"] }, isActive: true },
    select: { id: true },
  });
  if (admins.length > 0) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: "New Listing Pending Verification",
        message: `${auth.user.shopName} submitted "${data.title}" (${data.modelName}) for review.`,
        link: "/admin/listings",
      })),
    });
  }

  revalidatePath("/admin/listings");
  return NextResponse.json({ product }, { status: 201 });
}
