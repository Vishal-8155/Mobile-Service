import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { listingSchema } from "@/backend/lib/listing-validation";
import {
  getMarketplaceAccountUrl,
  getMarketplaceProductUrl,
  notifyAccountAlertCourier,
} from "@/backend/lib/courier";

const statusSchema = z.object({
  status: z.enum(["PUBLISHED", "ARCHIVED", "REJECTED"]),
  note: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      seller: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });
  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Full inventory edit from Admin Edit Form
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
      select: { id: true, slug: true, status: true },
    });

    return NextResponse.json({ product: updated });
  }

  // Status moderation
  if (product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      { error: `Cannot change status of a ${product.status.toLowerCase()} listing` },
      { status: 409 }
    );
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.product.update({
    where: { id: product.id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.note !== undefined
        ? { verificationNote: parsed.data.note }
        : {}),
    },
    select: { id: true, status: true },
  });

  const notifTitle =
    parsed.data.status === "PUBLISHED"
      ? "Listing Verified & Live"
      : parsed.data.status === "REJECTED"
        ? "Listing Rejected"
        : "Listing Archived";
  const notifMessage =
    parsed.data.status === "PUBLISHED"
      ? `Your listing "${product.title}" (${product.modelName}) has been verified and is now live.`
      : parsed.data.status === "REJECTED"
        ? `Your listing "${product.title}" was rejected.${parsed.data.note ? ` Reason: ${parsed.data.note}` : ""}`
        : `Your listing "${product.title}" was archived by admin.`;

  await prisma.notification.create({
    data: {
      userId: product.sellerId,
      title: notifTitle,
      message: notifMessage,
      link: "/account",
    },
  });

  if (parsed.data.status === "PUBLISHED" || parsed.data.status === "REJECTED") {
    const isLive = parsed.data.status === "PUBLISHED";
    void notifyAccountAlertCourier({
      recipient: product.seller,
      subjectLine: `${notifTitle}: ${product.title}`,
      headline: notifTitle,
      messageBody: notifMessage,
      highlightBox: isLive
        ? `Listed Price: ₹${product.price.toLocaleString("en-IN")} • Model: ${product.modelName}`
        : `Listing: ${product.title}${parsed.data.note ? ` • Reason: ${parsed.data.note}` : ""}`,
      ctaLabel: isLive ? "View Live Listing" : "Review in Account",
      ctaUrl: isLive
        ? getMarketplaceProductUrl(product.slug)
        : getMarketplaceAccountUrl(),
      idempotencyKey: `listing-${product.id}-${parsed.data.status}-${updated.status}-${Date.now()}`,
      tags: ["listings", parsed.data.status.toLowerCase()],
    });
  }

  revalidatePath("/");
  revalidatePath("/mobiles");
  revalidatePath("/admin/listings");

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, status: true, title: true },
  });

  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  if (product.status === "RESERVED") {
    return NextResponse.json(
      { error: "Cannot delete a reserved listing with an active order. Cancel the order first." },
      { status: 409 }
    );
  }

  await prisma.product.delete({ where: { id: product.id } });
  return NextResponse.json({ deleted: true, id: product.id });
}
