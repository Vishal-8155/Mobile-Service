import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";
import {
  encryptOtp,
  generateOtpCode,
  getClientIp,
  verifyOtpCodeDetailed,
} from "@/backend/lib/security";
import { SELLER_HOLD_DAYS } from "@/backend/lib/order-ledger";
import {
  notifyOrderDeliveredCourier,
  notifyOrderOtpCourier,
  notifyOrderTransitCourier,
} from "@/backend/lib/courier";

const MAX_OTP_ATTEMPTS = 5;

const verifySchema = z.object({
  step: z.enum(["PICKUP", "HANDOVER"]),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
  pickupPhotoUrl: z.string().trim().min(1).max(500).optional(),
  lockChecklist: z
    .object({
      lockFree: z.boolean(),
      powersOn: z.boolean(),
      conditionMatches: z.boolean(),
      imeiMatches: z.boolean(),
    })
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ip = getClientIp(req);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid OTP payload" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      buyer: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
      seller: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.deliveryPartnerId !== auth.user.id) {
    return NextResponse.json(
      { error: "You are not assigned to this delivery" },
      { status: 403 }
    );
  }

  const { step, otp, pickupPhotoUrl, lockChecklist } = parsed.data;
  const verifierName = auth.user.name;

  if (step === "PICKUP") {
    if (
      lockChecklist &&
      (!lockChecklist.lockFree ||
        !lockChecklist.powersOn ||
        !lockChecklist.conditionMatches ||
        !lockChecklist.imeiMatches)
    ) {
      return NextResponse.json(
        { error: "All 4 pickup inspection checks must pass before verification" },
        { status: 400 }
      );
    }
    if (
      order.status !== "PICKUP_ASSIGNED" &&
      order.status !== "PICKUP_VERIFICATION_PENDING"
    ) {
      return NextResponse.json(
        { error: "Order is not awaiting pickup verification" },
        { status: 409 }
      );
    }
    if (order.pickupOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return NextResponse.json(
        {
          error: "Maximum OTP attempts reached. Contact admin to regenerate Pickup OTP.",
          remainingAttempts: 0,
        },
        { status: 429 }
      );
    }
    if (
      !order.pickupOtpEnc ||
      !order.pickupOtpExpiresAt ||
      new Date() > order.pickupOtpExpiresAt
    ) {
      return NextResponse.json(
        { error: "Pickup OTP has expired. Contact admin to regenerate." },
        { status: 410 }
      );
    }

    const otpStatus = verifyOtpCodeDetailed(otp, order.pickupOtpEnc);
    if (otpStatus === "DECRYPT_ERROR") {
      return NextResponse.json(
        {
          error:
            "Pickup OTP could not be decrypted (portal encryption key mismatch). Ensure OTP_SECRET or AUTH_SECRET matches across portals, or ask admin to regenerate.",
        },
        { status: 409 }
      );
    }
    if (otpStatus === "MISMATCH") {
      const claim = await prisma.order.updateMany({
        where: { id: order.id, pickupOtpAttempts: { lt: 5 } },
        data: { pickupOtpAttempts: { increment: 1 } },
      });
      if (claim.count === 0) {
        return NextResponse.json(
          {
            error: "Maximum OTP attempts reached. Contact admin to regenerate Pickup OTP.",
            remainingAttempts: 0,
          },
          { status: 429 }
        );
      }
      const nextAttempts = Math.min(MAX_OTP_ATTEMPTS, order.pickupOtpAttempts + 1);
      const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
      await prisma.$transaction([
        prisma.otpVerification.create({
          data: {
            orderId: order.id,
            type: "PICKUP",
            success: false,
            verifierId: auth.user.id,
            verifierName,
            ipAddress: ip,
          },
        }),
        prisma.orderEvent.create({
          data: {
            orderId: order.id,
            type: "PICKUP_OTP_FAILED",
            message: `Invalid pickup OTP attempt by delivery partner (${nextAttempts}/${MAX_OTP_ATTEMPTS}).`,
            actorName: verifierName,
          },
        }),
      ]);

      return NextResponse.json(
        {
          error: `Invalid Pickup OTP. ${remainingAttempts} attempt(s) remaining.`,
          remainingAttempts,
        },
        { status: 400 }
      );
    }

    const handoverOtp = generateOtpCode();
    const handoverOtpEnc = encryptOtp(handoverOtp);
    const handoverOtpExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.otpVerification.create({
        data: {
          orderId: order.id,
          type: "PICKUP",
          success: true,
          verifierId: auth.user.id,
          verifierName,
          ipAddress: ip,
        },
      });
      await tx.notification.createMany({
        data: [
          {
            userId: order.buyerId,
            title: "Out for Delivery — Mobile Collected",
            message: `${verifierName} collected ${order.productTitle} (${order.orderNumber}) and is out for delivery to your shop.`,
            link: `/orders/${order.id}`,
          },
          {
            userId: order.sellerId,
            title: "Mobile Picked Up!",
            message: `Your mobile ${order.productTitle} (${order.orderNumber}) was picked up by ${verifierName} and is in transit.`,
            link: `/orders/${order.id}`,
          },
        ],
      });
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: "COLLECTED",
          pickupOtpAttempts: 0,
          pickupVerifiedAt: new Date(),
          pickupVerifiedBy: verifierName,
          handoverOtpEnc,
          handoverOtpExpiresAt,
          handoverOtpAttempts: 0,
          events: {
            create: {
              type: "PICKUP_VERIFIED",
              message: [
                `Pickup OTP verified by ${verifierName}. Mobile collected & in transit.`,
                lockChecklist ? "4-point device-lock check passed." : null,
                pickupPhotoUrl ? `Evidence photo: ${pickupPhotoUrl}` : null,
              ]
                .filter(Boolean)
                .join(" "),
              actorName: verifierName,
            },
          },
        },
      });
    });

    notifyOrderTransitCourier({
      recipient: order.buyer,
      role: "BUYER",
      order,
      stage: "COLLECTED",
      riderName: verifierName,
    });
    notifyOrderTransitCourier({
      recipient: order.seller,
      role: "SELLER",
      order,
      stage: "COLLECTED",
      riderName: verifierName,
    });
    notifyOrderOtpCourier({
      recipient: order.buyer,
      order,
      otpType: "HANDOVER",
      otpCode: handoverOtp,
      validUntil: handoverOtpExpiresAt,
      requestNonce: `collected-${order.id}`,
    });

    return NextResponse.json({ order: updated });
  }

  // HANDOVER
  if (
    order.status !== "COLLECTED" &&
    order.status !== "HANDOVER_PENDING"
  ) {
    return NextResponse.json(
      { error: "Order is not ready for handover verification" },
      { status: 409 }
    );
  }
  if (order.handoverOtpAttempts >= MAX_OTP_ATTEMPTS) {
    return NextResponse.json(
      {
        error: "Maximum OTP attempts reached. Contact admin to regenerate Handover OTP.",
        remainingAttempts: 0,
      },
      { status: 429 }
    );
  }
  if (
    !order.handoverOtpEnc ||
    !order.handoverOtpExpiresAt ||
    new Date() > order.handoverOtpExpiresAt
  ) {
    return NextResponse.json(
      { error: "Handover OTP has expired. Contact admin to regenerate." },
      { status: 410 }
    );
  }

  const otpStatus = verifyOtpCodeDetailed(otp, order.handoverOtpEnc);
  if (otpStatus === "DECRYPT_ERROR") {
    return NextResponse.json(
      {
        error:
          "Handover OTP could not be decrypted (portal encryption key mismatch). Ensure OTP_SECRET or AUTH_SECRET matches across portals, or ask admin to regenerate.",
      },
      { status: 409 }
    );
  }
  if (otpStatus === "MISMATCH") {
    const claim = await prisma.order.updateMany({
      where: { id: order.id, handoverOtpAttempts: { lt: 5 } },
      data: { handoverOtpAttempts: { increment: 1 } },
    });
    if (claim.count === 0) {
      return NextResponse.json(
        {
          error: "Maximum OTP attempts reached. Contact admin to regenerate Handover OTP.",
          remainingAttempts: 0,
        },
        { status: 429 }
      );
    }
    const nextAttempts = Math.min(MAX_OTP_ATTEMPTS, order.handoverOtpAttempts + 1);
    const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
    await prisma.$transaction([
      prisma.otpVerification.create({
        data: {
          orderId: order.id,
          type: "HANDOVER",
          success: false,
          verifierId: auth.user.id,
          verifierName,
          ipAddress: ip,
        },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          type: "HANDOVER_OTP_FAILED",
          message: `Invalid handover OTP attempt by delivery partner (${nextAttempts}/${MAX_OTP_ATTEMPTS}).`,
          actorName: verifierName,
        },
      }),
    ]);

    return NextResponse.json(
      {
        error: `Invalid Handover OTP. ${remainingAttempts} attempt(s) remaining.`,
        remainingAttempts,
      },
      { status: 400 }
    );
  }

  const handoverAt = new Date();
  const holdUntil = new Date(
    handoverAt.getTime() + SELLER_HOLD_DAYS * 24 * 60 * 60 * 1000
  );

  const updated = await prisma.$transaction(async (tx) => {
    await tx.otpVerification.create({
      data: {
        orderId: order.id,
        type: "HANDOVER",
        success: true,
        verifierId: auth.user.id,
        verifierName,
        ipAddress: ip,
      },
    });
    if (order.productId) {
      await tx.product.updateMany({
        where: { id: order.productId, status: "RESERVED" },
        data: { status: "SOLD" },
      });
    }
    await tx.notification.createMany({
      data: [
        {
          userId: order.sellerId,
          title: "Order Delivered & Completed",
          message: `Your sale ${order.orderNumber} (${order.productTitle}) has been delivered.`,
          link: `/orders/${order.id}`,
        },
        {
          userId: order.buyerId,
          title: "Order Delivered & Completed",
          message: `Your order ${order.orderNumber} (${order.productTitle}) handover is complete.`,
          link: `/orders/${order.id}`,
        },
      ],
    });
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        paymentStatus: "COLLECTED",
        handoverOtpAttempts: 0,
        handoverVerifiedAt: handoverAt,
        handoverVerifiedBy: verifierName,
        events: {
          create: {
            type: "ORDER_COMPLETED",
            message: `Handover OTP verified by ${verifierName}. COD collected & delivery completed.`,
            actorName: verifierName,
          },
        },
      },
    });
    await tx.sellerPayout.upsert({
      where: { orderId: order.id },
      update: {},
      create: {
        orderId: order.id,
        sellerId: order.sellerId,
        amountPaise: order.sellerPayout * 100,
        holdUntil,
        status: "HELD",
        note: `Held for ${SELLER_HOLD_DAYS}-day checking warranty window`,
      },
    });
    return updatedOrder;
  });

  notifyOrderDeliveredCourier({
    order,
    buyer: order.buyer,
    seller: order.seller,
    deliveredAt: handoverAt,
    warrantyEndsAt: holdUntil,
    payoutEligibleAt: holdUntil,
  });

  return NextResponse.json({ order: updated });
}
