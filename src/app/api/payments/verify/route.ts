import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyRazorpaySignature } from "@/lib/integrations";
import {
  InventoryStatus,
  MovementType,
  OrderStatus,
  PaymentStatus,
} from "@prisma/client";
import { syncProductStockStatus } from "@/lib/inventory";
import { createAdminNotification } from "@/lib/activity";
import { getCartSessionId, getCurrentUser } from "@/lib/auth";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

const verifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

const cancelPaymentSchema = z.object({
  orderId: z.string().min(1),
  failed: z.literal(true),
  reason: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Handle customer cancelling / failing payment modal -> release reserved units safely
    if (body.failed === true) {
      const parsedFail = cancelPaymentSchema.safeParse(body);
      if (!parsedFail.success) {
        return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      }
      const order = await prisma.order.findUnique({
        where: { id: parsedFail.data.orderId },
        include: { items: true },
      });
      if (!order || order.paymentStatus === PaymentStatus.PAID) {
        return NextResponse.json({ error: "Order cannot be released" }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.payment.updateMany({
          where: { orderId: order.id },
          data: { status: "FAILED" },
        });
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            status: OrderStatus.CANCELLED,
            cancelReason: parsedFail.data.reason || "Payment cancelled by customer",
          },
        });
        for (const item of order.items) {
          if (item.inventoryUnitId) {
            await tx.inventoryUnit.updateMany({
              where: {
                id: item.inventoryUnitId,
                status: InventoryStatus.RESERVED,
              },
              data: {
                status: InventoryStatus.AVAILABLE,
                reservedUntil: null,
                reservedBySession: null,
              },
            });
            await tx.stockMovement.create({
              data: {
                unitId: item.inventoryUnitId,
                productId: item.productId,
                type: MovementType.RELEASED,
                previousStatus: InventoryStatus.RESERVED,
                newStatus: InventoryStatus.AVAILABLE,
                reason: `Payment failed/cancelled for ${order.orderNumber}`,
              },
            });
          }
        }
      }, { maxWait: 10000, timeout: 25000 });

      for (const pid of Array.from(new Set(order.items.map((i) => i.productId)))) {
        await syncProductStockStatus(pid);
      }
      invalidateCatalogCache();

      return NextResponse.json({ released: true });
    }

    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing Razorpay verification fields." },
        { status: 400 }
      );
    }

    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      parsed.data;

    const validSignature = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!validSignature) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return NextResponse.json({ verified: true, order });
    }

    const user = await getCurrentUser();
    const cartSid = await getCartSessionId();

    const updatedOrder = await prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { orderId: order.id, gatewayOrderId: razorpay_order_id },
        data: {
          gatewayPaymentId: razorpay_payment_id,
          gatewaySignature: razorpay_signature,
          status: "CAPTURED",
        },
      });

      const currentHistory = Array.isArray(order.statusHistory)
        ? order.statusHistory
        : [];

      const nextOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.PAID,
          status: OrderStatus.PAYMENT_CONFIRMED,
          statusHistory: [
            ...currentHistory,
            {
              status: OrderStatus.PAYMENT_CONFIRMED,
              note: `Payment verified via Razorpay (${razorpay_payment_id})`,
              timestamp: new Date().toISOString(),
              by: "Payment Gateway",
            },
          ],
        },
        include: { items: true },
      });

      for (const item of order.items) {
        if (item.inventoryUnitId) {
          await tx.inventoryUnit.updateMany({
            where: { id: item.inventoryUnitId },
            data: {
              status: InventoryStatus.SOLD,
              reservedUntil: null,
              reservedBySession: null,
              soldAt: new Date(),
            },
          });
          await tx.stockMovement.create({
            data: {
              unitId: item.inventoryUnitId,
              productId: item.productId,
              type: MovementType.SOLD,
              previousStatus: InventoryStatus.RESERVED,
              newStatus: InventoryStatus.SOLD,
              reason: `Payment captured for ${order.orderNumber}`,
            },
          });
        }
        await tx.product.update({
          where: { id: item.productId },
          data: { salesCount: { increment: item.quantity } },
        });
      }

      await tx.delivery.upsert({
        where: { orderId: order.id },
        update: {},
        create: {
          orderId: order.id,
          status: "PENDING",
          estimatedDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        },
      });

      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          totalOrders: { increment: 1 },
          totalSpent: { increment: order.totalAmount },
          lastPurchaseAt: new Date(),
        },
      });

      if (user || cartSid) {
        await tx.cartItem.deleteMany({
          where: user ? { userId: user.id } : { sessionId: cartSid ?? "" },
        });
      }

      return nextOrder;
    }, { maxWait: 10000, timeout: 25000 });

    for (const pid of Array.from(new Set(order.items.map((i) => i.productId)))) {
      await syncProductStockStatus(pid);
    }
    invalidateCatalogCache();

    await createAdminNotification({
      title: `Paid Order ${order.orderNumber}`,
      message: `₹${order.totalAmount.toLocaleString("en-IN")} confirmed via Razorpay.`,
      type: "ORDER",
      link: `/admin/orders/${order.id}`,
    });

    return NextResponse.json({ verified: true, order: updatedOrder });
  } catch (err) {
    console.error("Payment verification error:", err);
    return NextResponse.json(
      { error: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
