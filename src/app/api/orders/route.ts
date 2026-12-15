import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDealerUnlockedApi, verifyPassword } from "@/backend/lib/auth";
import { encryptOtp, generateOtpCode } from "@/backend/lib/security";
import { CONDITION_LABELS, calculateOrderFees } from "@/backend/lib/format";
import { notifyOrderBookedCourier } from "@/backend/lib/courier";

const createOrderSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  phone: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  portalPin: z.string().trim().optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export async function GET() {
  // Requires trade_dealer_unlocked cookie when Portal PIN is configured.
  const auth = await requireDealerUnlockedApi();
  if (auth.error) return auth.error;

  const orders = await prisma.order.findMany({
    where: {
      OR: [{ buyerId: auth.user.id }, { sellerId: auth.user.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      productTitle: true,
      brandName: true,
      productImage: true,
      ram: true,
      storage: true,
      condition: true,
      price: true,
      paymentMethod: true,
      paymentStatus: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const sanitized = orders.map(({ buyerId, ...rest }) => ({
    ...rest,
    role: buyerId === auth.user.id ? "BUYER" : "SELLER",
  }));

  return NextResponse.json({ orders: sanitized });
}

export async function POST(req: Request) {
  const auth = await requireDealerUnlockedApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order data" },
      { status: 400 }
    );
  }

  const { productId, phone, notes, portalPin } = parsed.data;
  const rawHeaderKey = req.headers.get("idempotency-key")?.trim();
  const idempotencyKey =
    (rawHeaderKey && rawHeaderKey.length >= 8 && rawHeaderKey.length <= 128
      ? rawHeaderKey
      : parsed.data.idempotencyKey) || null;

  if (idempotencyKey) {
    const existing = await prisma.order.findFirst({
      where: { idempotencyKey, buyerId: auth.user.id },
      select: { id: true, orderNumber: true },
    });
    if (existing) {
      return NextResponse.json(
        { order: { id: existing.id, orderNumber: existing.orderNumber } },
        { status: 200 }
      );
    }
  }

  // Pre-check product availability before expensive bcrypt PIN verification
  const preCheck = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true, sellerId: true },
  });
  if (!preCheck) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  if (preCheck.sellerId === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot order your own listing" },
      { status: 400 }
    );
  }
  if (preCheck.status !== "PUBLISHED") {
    return NextResponse.json(
      { error: "This device is no longer available" },
      { status: 409 }
    );
  }

  // Verify Portal PIN if set
  const dbBuyer = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { portalPinHash: true },
  });
  if (dbBuyer?.portalPinHash) {
    if (!portalPin || !(await verifyPassword(portalPin, dbBuyer.portalPinHash))) {
      return NextResponse.json(
        { error: "Valid Portal PIN is required to place an order" },
        { status: 403 }
      );
    }
  }

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        include: {
          brand: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      });

      if (!product) {
        throw new Error("NOT_FOUND");
      }
      if (product.sellerId === auth.user.id) {
        throw new Error("OWN_PRODUCT");
      }
      if (product.status !== "PUBLISHED") {
        throw new Error("NOT_AVAILABLE");
      }

      const updated = await tx.product.updateMany({
        where: { id: product.id, status: "PUBLISHED" },
        data: { status: "RESERVED" },
      });

      if (updated.count === 0) {
        throw new Error("NOT_AVAILABLE");
      }

      const orderNumber = `TRD-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`;

      const pickupOtp = generateOtpCode();
      const pickupOtpEnc = encryptOtp(pickupOtp);
      const pickupOtpExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const handoverOtp = generateOtpCode();
      const handoverOtpEnc = encryptOtp(handoverOtp);
      const handoverOtpExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

      const fees = calculateOrderFees(product.price);

      const created = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey,
          buyerId: auth.user.id,
          sellerId: product.sellerId,
          productId: product.id,
          productTitle: product.title,
          brandName: product.brand.name,
          productImage: product.images[0]?.url ?? null,
          ram: product.ram,
          storage: product.storage,
          condition: CONDITION_LABELS[product.condition],
          price: product.price,
          deliveryFee: fees.deliveryFee,
          platformFee: fees.platformFee,
          promoDiscount: fees.promoDiscount,
          buyerTotal: fees.buyerTotal,
          sellerPayout: fees.sellerPayout,
          paymentMethod: "COD",
          paymentStatus: "PENDING",
          buyerPhone: phone || auth.user.phone || null,
          notes: notes || null,
          status: "RECEIVED",
          pickupOtpEnc,
          pickupOtpExpiresAt,
          handoverOtpEnc,
          handoverOtpExpiresAt,
          events: {
            create: {
              type: "ORDER_CREATED",
              message: "COD order placed. Pickup OTP generated.",
              actorName: auth.user.shopName,
            },
          },
          ledgerEntries: {
            create: [
              {
                userId: auth.user.id,
                entryType: "BUYER_ORDER_TOTAL",
                direction: "DEBIT",
                amountPaise: fees.buyerTotal * 100,
                note: `Order ${orderNumber} total (price + delivery + platform fee)`,
              },
              {
                userId: product.sellerId,
                entryType: "SELLER_PAYOUT_ACCRUAL",
                direction: "CREDIT",
                amountPaise: fees.sellerPayout * 100,
                note: `Order ${orderNumber} net seller payout`,
              },
              {
                entryType: "DELIVERY_FEE",
                direction: "CREDIT",
                amountPaise: fees.deliveryFee * 100,
                note: `Order ${orderNumber} delivery fee`,
              },
              {
                entryType: "PLATFORM_FEE",
                direction: "CREDIT",
                amountPaise: fees.platformFee * 100,
                note: `Order ${orderNumber} platform fee`,
              },
            ],
          },
        },
        select: {
          id: true,
          orderNumber: true,
          sellerId: true,
          productTitle: true,
          price: true,
          buyerTotal: true,
          sellerPayout: true,
          seller: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              shopName: true,
            },
          },
        },
      });

      return { created, pickupOtp, pickupOtpExpiresAt };
    }, { maxWait: 10000, timeout: 20000 });

    const { created: order, pickupOtp, pickupOtpExpiresAt } = booking;

    await prisma.notification.createMany({
      data: [
        {
          userId: order.sellerId,
          title: "New Mobile Sale Order!",
          message: `Order ${order.orderNumber} (${order.productTitle}) placed. Keep your Pickup OTP ready once a delivery partner is assigned.`,
          link: `/orders/${order.id}`,
        },
        {
          userId: auth.user.id,
          title: "Order Placed Successfully",
          message: `Your order ${order.orderNumber} (${order.productTitle}) is confirmed. We will notify you when a delivery partner is assigned.`,
          link: `/orders/${order.id}`,
        },
      ],
    });

    notifyOrderBookedCourier({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        productTitle: order.productTitle,
        price: order.price,
        buyerTotal: order.buyerTotal,
        sellerPayout: order.sellerPayout,
      },
      buyer: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email,
        phone: auth.user.phone,
        shopName: auth.user.shopName,
        username: auth.user.username,
        accountType: auth.user.accountType,
      },
      seller: order.seller,
      pickupOtp,
      pickupValidUntil: pickupOtpExpiresAt,
    });

    return NextResponse.json({ order: { id: order.id, orderNumber: order.orderNumber } }, { status: 201 });
  } catch (err) {
    if (
      idempotencyKey &&
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2002"
    ) {
      const existing = await prisma.order.findFirst({
        where: { buyerId: auth.user.id, idempotencyKey },
        select: { id: true, orderNumber: true },
      });
      if (existing) {
        return NextResponse.json(
          { order: existing, idempotentReplay: true },
          { status: 200 }
        );
      }
    }
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (code === "OWN_PRODUCT") {
      return NextResponse.json(
        { error: "You cannot order your own listing" },
        { status: 400 }
      );
    }
    if (code === "NOT_AVAILABLE") {
      return NextResponse.json(
        { error: "This device is no longer available" },
        { status: 409 }
      );
    }
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: "Failed to place order" },
      { status: 500 }
    );
  }
}
