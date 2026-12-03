import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import {
  encryptOtp,
  generateOtpCode,
  getClientIp,
  verifyOtpCode,
} from "@/lib/security";

const MAX_OTP_ATTEMPTS = 5;

const orderActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign_pickup"),
    pickupPersonName: z.string().trim().min(2, "Pickup person name is required").max(80),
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

  const order = await prisma.order.findUnique({ where: { id } });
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
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PICKUP_ASSIGNED",
        pickupPersonName: data.pickupPersonName,
        events: {
          create: {
            type: "PICKUP_ASSIGNED",
            message: `Pickup assigned to ${data.pickupPersonName}.`,
            actorName: actor,
          },
        },
      },
    });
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
    return NextResponse.json({ order: updated });
  }

  // cancel
  if (order.status === "COMPLETED" || order.status === "CANCELLED") {
    return NextResponse.json(
      { error: "Order is already closed" },
      { status: 409 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (order.productId) {
      await tx.product.updateMany({
        where: { id: order.productId, status: "RESERVED" },
        data: { status: "PUBLISHED" },
      });
    }
    return tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelReason: data.reason,
        events: {
          create: {
            type: "ORDER_CANCELLED",
            message: `Order cancelled: ${data.reason}`,
            actorName: actor,
          },
        },
      },
    });
  });

  return NextResponse.json({ order: updated });
}
