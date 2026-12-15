import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { logAdminAction } from "@/backend/lib/admin-audit";
import { sendPushToUser } from "@/backend/lib/push";
import {
  encryptOtp,
  generateOtpCode,
  getClientIp,
  verifyOtpCode,
} from "@/backend/lib/security";
import {
  getMarketplaceOrderUrl,
  getRiderOrderUrl,
  notifyAccountAlertCourier,
  notifyOrderOtpCourier,
  notifyOrderTransitCourier,
} from "@/backend/lib/courier";

const MAX_OTP_ATTEMPTS = 5;

const orderActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign_pickup"),
    pickupPersonName: z.string().trim().max(80).optional(),
    deliveryPartnerId: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal("reassign_delivery"),
    deliveryPartnerId: z.string().min(1, "Select a delivery partner"),
    reason: z.string().trim().max(300).optional(),
    forceOffline: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("begin_pickup_verification"),
  }),
  z.object({
    action: z.literal("verify_pickup"),
    otp: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
    verifierName: z.string().trim().max(80).optional(),
  }),
  z.object({
    action: z.literal("begin_handover"),
  }),
  z.object({
    action: z.literal("verify_handover"),
    otp: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
    verifierName: z.string().trim().max(80).optional(),
  }),
  z.object({
    action: z.literal("regenerate_otp"),
    type: z.enum(["PICKUP", "HANDOVER"]),
  }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().min(3, "Cancel reason is required").max(300),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ip = getClientIp(req);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = orderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid action" },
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
      deliveryPartner: {
        select: { id: true, name: true, email: true, phone: true, shopName: true },
      },
    },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const data = parsed.data;
  const actor = auth.user.name;

  if (data.action === "assign_pickup") {
    if (order.status !== "RECEIVED") {
      return NextResponse.json(
        { error: "Pickup can only be assigned when order is RECEIVED" },
        { status: 409 }
      );
    }

    let partnerName = data.pickupPersonName?.trim() || "";
    let partnerId: string | null = null;
    let assignedPartner: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
    } | null = null;

    if (data.deliveryPartnerId) {
      const partner = await prisma.user.findUnique({
        where: { id: data.deliveryPartnerId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          accountType: true,
          isActive: true,
        },
      });
      if (!partner || partner.accountType !== "DELIVERY" || !partner.isActive) {
        return NextResponse.json(
          { error: "Selected delivery partner is not active" },
          { status: 400 }
        );
      }
      partnerId = partner.id;
      partnerName = partner.name;
      assignedPartner = partner;
    }

    if (partnerName.length < 2) {
      return NextResponse.json(
        { error: "Select a delivery partner or enter a pickup person name" },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PICKUP_ASSIGNED",
        deliveryPartnerId: partnerId,
        pickupPersonName: partnerName,
        events: {
          create: {
            type: "PICKUP_ASSIGNED",
            message: `Pickup assigned to ${partnerName}.`,
            actorName: actor,
          },
        },
      },
    });

    await Promise.all([
      prisma.notification.createMany({
        data: [
          {
            userId: order.sellerId,
            title: "Pickup Assigned — Keep OTP Ready",
            message: `${partnerName} is assigned to pick up ${order.productTitle} (${order.orderNumber}). Open the order to view your Pickup OTP.`,
            link: `/orders/${order.id}`,
          },
          {
            userId: order.buyerId,
            title: "Pickup Partner Assigned",
            message: `${partnerName} has been assigned to collect ${order.productTitle} (${order.orderNumber}) from the seller.`,
            link: `/orders/${order.id}`,
          },
          ...(partnerId
            ? [
                {
                  userId: partnerId,
                  title: "New Delivery Assigned",
                  message: `Order ${order.orderNumber} (${order.productTitle}) has been assigned to you. Tap to accept & confirm pickup.`,
                  link: `/delivery/orders/${order.id}`,
                },
              ]
            : []),
        ],
      }),
      ...(partnerId
        ? [
            sendPushToUser(partnerId, {
              title: "New Delivery Assigned",
              body: `Order ${order.orderNumber} (${order.productTitle}) assigned to you.`,
              url: `/delivery/orders/${order.id}`,
            }).catch(() => {}),
          ]
        : []),
    ]);

    notifyOrderTransitCourier({
      recipient: order.seller,
      role: "SELLER",
      order,
      stage: "PICKUP_ASSIGNED",
      riderName: partnerName,
    });
    notifyOrderTransitCourier({
      recipient: order.buyer,
      role: "BUYER",
      order,
      stage: "PICKUP_ASSIGNED",
      riderName: partnerName,
    });
    if (assignedPartner) {
      notifyOrderTransitCourier({
        recipient: assignedPartner,
        role: "RIDER",
        order,
        stage: "PICKUP_ASSIGNED",
        riderName: partnerName,
      });
    }

    return NextResponse.json({ order: updated });
  }

  if (data.action === "reassign_delivery") {
    if (order.status === "COMPLETED" || order.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot reassign a closed order" },
        { status: 409 }
      );
    }
    const partner = await prisma.user.findUnique({
      where: { id: data.deliveryPartnerId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        accountType: true,
        isActive: true,
        isOnline: true,
      },
    });
    if (!partner || partner.accountType !== "DELIVERY" || !partner.isActive) {
      return NextResponse.json(
        { error: "Selected delivery partner is not active" },
        { status: 400 }
      );
    }
    if (!partner.isOnline && !data.forceOffline) {
      return NextResponse.json(
        { error: "Selected delivery partner is currently OFFLINE. Pass forceOffline to override." },
        { status: 409 }
      );
    }
    const previousPartnerId = order.deliveryPartnerId;
    const isFailedRecovery = order.status === "FAILED";
    const recoveredStatus = isFailedRecovery
      ? order.pickupVerifiedAt
        ? "HANDOVER_PENDING"
        : "PICKUP_ASSIGNED"
      : order.status === "RECEIVED"
        ? "PICKUP_ASSIGNED"
        : undefined;
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        deliveryPartnerId: partner.id,
        pickupPersonName: partner.name,
        ...(recoveredStatus ? { status: recoveredStatus } : {}),
        ...(isFailedRecovery
          ? { deliveryFailedAt: null, failureReason: null }
          : {}),
        events: {
          create: {
            type: isFailedRecovery ? "DELIVERY_RECOVERED" : "DELIVERY_REASSIGNED",
            message: `${isFailedRecovery ? "Failed delivery recovered and reassigned" : "Delivery assigned"} to ${partner.name}.${data.reason ? ` Reason: ${data.reason}` : ""}`,
            actorName: actor,
          },
        },
      },
    });
    const notifications = [
      {
        userId: partner.id,
        title: "New Delivery Assigned",
        message: `Order ${order.orderNumber} (${order.productTitle}) has been assigned to you.`,
        link: `/delivery/orders/${order.id}`,
      },
    ];
    if (previousPartnerId && previousPartnerId !== partner.id) {
      notifications.push({
        userId: previousPartnerId,
        title: "Delivery Reassigned",
        message: `Order ${order.orderNumber} (${order.productTitle}) was reassigned to another partner.`,
        link: `/delivery`,
      });
    }
    await Promise.all([
      prisma.notification.createMany({ data: notifications }),
      sendPushToUser(partner.id, {
        title: "New Delivery Assigned",
        body: `Order ${order.orderNumber} (${order.productTitle}) has been assigned to you.`,
        url: `/delivery/orders/${order.id}`,
      }).catch(() => {}),
      logAdminAction({
        actorId: auth.user.id,
        actorName: actor,
        actorRole: auth.user.accountType,
        action: "REASSIGN_DELIVERY",
        targetType: "Order",
        targetId: order.id,
        reason: data.reason,
        req,
        metadata: { previousPartnerId, newPartnerId: partner.id },
      }),
    ]);

    const reassignNonce = `reassign-${partner.id}-${Date.now()}`;
    notifyOrderTransitCourier({
      recipient: partner,
      role: "RIDER",
      order,
      stage: "PICKUP_ASSIGNED",
      riderName: partner.name,
      nonce: reassignNonce,
    });
    notifyOrderTransitCourier({
      recipient: order.buyer,
      role: "BUYER",
      order,
      stage: "REASSIGNED",
      riderName: partner.name,
      nonce: reassignNonce,
    });
    if (!order.pickupVerifiedAt) {
      notifyOrderTransitCourier({
        recipient: order.seller,
        role: "SELLER",
        order,
        stage: "REASSIGNED",
        riderName: partner.name,
        nonce: reassignNonce,
      });
    }

    return NextResponse.json({ order: updated });
  }

  if (data.action === "begin_pickup_verification") {
    if (order.status !== "PICKUP_ASSIGNED") {
      return NextResponse.json(
        { error: "Order must be PICKUP_ASSIGNED to begin pickup verification" },
        { status: 409 }
      );
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PICKUP_VERIFICATION_PENDING",
        events: {
          create: {
            type: "PICKUP_VERIFICATION_PENDING",
            message: "Pickup verification started.",
            actorName: actor,
          },
        },
      },
    });
    return NextResponse.json({ order: updated });
  }

  if (data.action === "verify_pickup") {
    if (
      order.status !== "PICKUP_ASSIGNED" &&
      order.status !== "PICKUP_VERIFICATION_PENDING"
    ) {
      return NextResponse.json(
        { error: "Order is not ready for pickup verification" },
        { status: 409 }
      );
    }
    if (order.pickupOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return NextResponse.json(
        {
          error: "Maximum OTP attempts reached. Regenerate Pickup OTP first.",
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
        { error: "Pickup OTP has expired. Regenerate OTP to continue." },
        { status: 410 }
      );
    }

    const verifierName = data.verifierName || order.pickupPersonName || actor;
    const isMatch = verifyOtpCode(data.otp, order.pickupOtpEnc);

    if (!isMatch) {
      const nextAttempts = order.pickupOtpAttempts + 1;
      const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: { pickupOtpAttempts: nextAttempts },
        }),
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
            message: `Invalid pickup OTP attempt (${nextAttempts}/${MAX_OTP_ATTEMPTS}).`,
            actorName: verifierName,
          },
        }),
      ]);

      return NextResponse.json(
        {
          error: `Invalid pickup OTP. ${remainingAttempts} attempt(s) remaining.`,
          remainingAttempts,
        },
        { status: 400 }
      );
    }

    const handoverOtpEnc =
      order.handoverOtpEnc ?? encryptOtp(generateOtpCode());
    const handoverOtpExpiresAt =
      order.handoverOtpExpiresAt ??
      new Date(Date.now() + 48 * 60 * 60 * 1000);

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
              message: `Pickup OTP verified by ${verifierName}. Device collected & handover OTP generated.`,
              actorName: verifierName,
            },
          },
        },
      });
    });

    return NextResponse.json({ order: updated });
  }

  if (data.action === "begin_handover") {
    if (order.status !== "COLLECTED") {
      return NextResponse.json(
        { error: "Order must be COLLECTED to begin handover" },
        { status: 409 }
      );
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "HANDOVER_PENDING",
        events: {
          create: {
            type: "HANDOVER_PENDING",
            message: "Out for handover verification.",
            actorName: actor,
          },
        },
      },
    });
    return NextResponse.json({ order: updated });
  }

  if (data.action === "verify_handover") {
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
          error: "Maximum OTP attempts reached. Regenerate Handover OTP first.",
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
        { error: "Handover OTP has expired. Regenerate OTP to continue." },
        { status: 410 }
      );
    }

    const verifierName = data.verifierName || order.pickupPersonName || actor;
    const isMatch = verifyOtpCode(data.otp, order.handoverOtpEnc);

    if (!isMatch) {
      const nextAttempts = order.handoverOtpAttempts + 1;
      const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: { handoverOtpAttempts: nextAttempts },
        }),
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
            message: `Invalid handover OTP attempt (${nextAttempts}/${MAX_OTP_ATTEMPTS}).`,
            actorName: verifierName,
          },
        }),
      ]);

      return NextResponse.json(
        {
          error: `Invalid handover OTP. ${remainingAttempts} attempt(s) remaining.`,
          remainingAttempts,
        },
        { status: 400 }
      );
    }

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
      return tx.order.update({
        where: { id: order.id },
        data: {
          status: "COMPLETED",
          paymentStatus: "COLLECTED",
          handoverOtpAttempts: 0,
          handoverVerifiedAt: new Date(),
          handoverVerifiedBy: verifierName,
          events: {
            create: {
              type: "ORDER_COMPLETED",
              message: `Handover OTP verified by ${verifierName}. COD order completed.`,
              actorName: verifierName,
            },
          },
        },
      });
    });

    return NextResponse.json({ order: updated });
  }

  if (data.action === "regenerate_otp") {
    if (order.status === "COMPLETED" || order.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot regenerate OTP for a closed order" },
        { status: 409 }
      );
    }
    const newOtp = generateOtpCode();
    const enc = encryptOtp(newOtp);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    if (data.type === "PICKUP") {
      if (order.pickupVerifiedAt) {
        return NextResponse.json(
          { error: "Pickup OTP has already been verified" },
          { status: 409 }
        );
      }
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          pickupOtpEnc: enc,
          pickupOtpExpiresAt: expiresAt,
          pickupOtpAttempts: 0,
          events: {
            create: {
              type: "PICKUP_OTP_REGENERATED",
              message: "Pickup OTP regenerated by admin.",
              actorName: actor,
            },
          },
        },
      });
      notifyOrderOtpCourier({
        recipient: order.seller,
        order,
        otpType: "PICKUP",
        otpCode: newOtp,
        validUntil: expiresAt,
        requestNonce: `regen-pickup-${Date.now()}`,
      });
      return NextResponse.json({ order: updated });
    }

    if (order.handoverVerifiedAt) {
      return NextResponse.json(
        { error: "Handover OTP has already been verified" },
        { status: 409 }
      );
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        handoverOtpEnc: enc,
        handoverOtpExpiresAt: expiresAt,
        handoverOtpAttempts: 0,
        events: {
          create: {
            type: "HANDOVER_OTP_REGENERATED",
            message: "Handover OTP regenerated by admin.",
            actorName: actor,
          },
        },
      },
    });
    notifyOrderOtpCourier({
      recipient: order.buyer,
      order,
      otpType: "HANDOVER",
      otpCode: newOtp,
      validUntil: expiresAt,
      requestNonce: `regen-handover-${Date.now()}`,
    });
    return NextResponse.json({ order: updated });
  }

  if (data.action === "cancel") {
  if (
    order.status === "COLLECTED" ||
    order.status === "HANDOVER_PENDING" ||
    order.status === "COMPLETED" ||
    order.status === "CANCELLED"
  ) {
    return NextResponse.json(
      {
        error:
          order.status === "COLLECTED" || order.status === "HANDOVER_PENDING"
            ? "Cannot cancel an order after pickup (COLLECTED / HANDOVER_PENDING). Use the return flow instead."
            : "Order is already closed",
      },
      { status: 409 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["RECEIVED", "PICKUP_ASSIGNED", "PICKUP_VERIFICATION_PENDING"] },
        pickupVerifiedAt: null,
      },
      data: {
        status: "CANCELLED",
        cancelReason: data.reason,
      },
    });
    if (claimed.count !== 1) {
      throw new Error("CONFLICT");
    }

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "ORDER_CANCELLED",
        message: `Order cancelled: ${data.reason}`,
        actorName: actor,
      },
    });

    const existingLedger = await tx.ledgerEntry.findMany({
      where: { orderId: order.id },
      select: { userId: true, entryType: true, direction: true, amountPaise: true },
    });
    if (existingLedger.length > 0) {
      await tx.ledgerEntry.createMany({
        data: existingLedger.map((entry) => ({
          orderId: order.id,
          userId: entry.userId,
          entryType: `${entry.entryType}_REVERSAL`,
          direction: entry.direction === "DEBIT" ? "CREDIT" : "DEBIT",
          amountPaise: entry.amountPaise,
          note: `Admin cancel reversal for ${order.orderNumber}: ${data.reason}`,
        })),
      });
    }

    if (order.productId) {
      await tx.product.updateMany({
        where: { id: order.productId, status: "RESERVED" },
        data: { status: "PUBLISHED" },
      });
    }
    return tx.order.findUniqueOrThrow({ where: { id: order.id } });
  });

  void notifyAccountAlertCourier({
    recipient: order.seller,
    subjectLine: `Order Cancelled by Admin: ${order.orderNumber}`,
    headline: "Order Cancelled",
    messageBody: `Order ${order.orderNumber} (${order.productTitle}) was cancelled by Admin. Your listing is published and live again.`,
    highlightBox: `Reason: ${data.reason}`,
    ctaLabel: "View Order",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `admin-cancel-seller-${order.id}`,
    tags: ["orders", "cancelled", "admin"],
  });
  void notifyAccountAlertCourier({
    recipient: order.buyer,
    subjectLine: `Order Cancelled by Admin: ${order.orderNumber}`,
    headline: "Order Cancelled",
    messageBody: `Your COD order ${order.orderNumber} (${order.productTitle}) was cancelled by Admin before pickup.`,
    highlightBox: `Reason: ${data.reason}`,
    ctaLabel: "View Order",
    ctaUrl: getMarketplaceOrderUrl(order.id),
    idempotencyKey: `admin-cancel-buyer-${order.id}`,
    tags: ["orders", "cancelled", "admin"],
  });
  if (order.deliveryPartner) {
    void notifyAccountAlertCourier({
      recipient: order.deliveryPartner,
      subjectLine: `Pickup Cancelled: ${order.orderNumber}`,
      headline: "Assigned Pickup Cancelled",
      messageBody: `Order ${order.orderNumber} (${order.productTitle}) was cancelled before pickup.`,
      highlightBox: `Reason: ${data.reason}`,
      ctaLabel: "Open Order",
      ctaUrl: getRiderOrderUrl(order.id),
      idempotencyKey: `admin-cancel-rider-${order.id}`,
      tags: ["orders", "cancelled", "rider"],
    });
  }

  return NextResponse.json({ order: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
