import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCartSessionId, getCurrentUser } from "@/lib/auth";
import {
  CouponType,
  InventoryStatus,
  MovementType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
} from "@prisma/client";
import { generateCode } from "@/lib/format";
import {
  releaseExpiredReservations,
  syncProductStockStatus,
} from "@/lib/inventory";
import { getBusinessSettings } from "@/lib/settings";
import {
  createRazorpayOrder,
  isRazorpayConfigured,
} from "@/lib/integrations";
import { createAdminNotification } from "@/lib/activity";
import { checkRateLimit } from "@/lib/rate-limit";
import { invalidateCatalogCache } from "@/lib/storefront-cache";

const checkoutSchema = z.object({
  fullName: z.string().min(2, "Full name is required").max(80),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  line1: z.string().min(5, "Street address is required").max(200),
  line2: z.string().max(150).optional().or(z.literal("")),
  city: z.string().min(2, "City is required").max(80),
  state: z.string().min(2, "State is required").max(80),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  paymentMethod: z.enum(["RAZORPAY", "UPI", "CARD", "NETBANKING", "COD"]),
  couponCode: z.string().trim().toUpperCase().optional().or(z.literal("")),
  saveAddress: z.boolean().optional(),
  buyNowItem: z
    .object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(5),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `checkout:${ip}`,
      limit: 12,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    await releaseExpiredReservations();

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout form" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const settings = await getBusinessSettings();
    const isCOD = data.paymentMethod === "COD";

    if (isCOD && !settings.codEnabled) {
      return NextResponse.json(
        { error: "Cash on Delivery is currently disabled." },
        { status: 400 }
      );
    }

    if (!isCOD && !isRazorpayConfigured()) {
      return NextResponse.json(
        {
          error:
            "Online payment gateway (Razorpay) is not configured yet. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables or choose Cash on Delivery.",
          code: "RAZORPAY_NOT_CONFIGURED",
        },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const cartSid = await getCartSessionId();

    // Determine items to order
    let requestedItems: Array<{ productId: string; quantity: number }> = [];
    if (data.buyNowItem) {
      requestedItems = [data.buyNowItem];
    } else {
      const cartWhere = user
        ? { userId: user.id }
        : cartSid
        ? { sessionId: cartSid }
        : null;
      if (!cartWhere) {
        return NextResponse.json(
          { error: "Your cart is empty." },
          { status: 400 }
        );
      }
      const cartRows = await prisma.cartItem.findMany({ where: cartWhere });
      requestedItems = cartRows.map((c) => ({
        productId: c.productId,
        quantity: c.quantity,
      }));
    }

    if (requestedItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const reservationExpiry = new Date(Date.now() + 15 * 60 * 1000);
    const orderNumber = generateCode("VC");

    const result = await prisma.$transaction(async (tx) => {
      // Upsert / link customer record
      let customer = user?.customerId
        ? await tx.customer.findUnique({ where: { id: user.customerId } })
        : await tx.customer.findUnique({ where: { phone: data.phone } });

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            userId: user?.id ?? null,
            name: data.fullName,
            phone: data.phone,
            email: data.email || user?.email || null,
          },
        });
      }

      if (data.saveAddress && customer) {
        await tx.address.create({
          data: {
            customerId: customer.id,
            label: "Home",
            fullName: data.fullName,
            phone: data.phone,
            line1: data.line1,
            line2: data.line2 || null,
            city: data.city,
            state: data.state,
            pincode: data.pincode,
          },
        });
      }

      let subtotal = 0;
      let totalTax = 0;
      const itemRecords: Array<{
        productId: string;
        inventoryUnitId: string;
        productTitle: string;
        productSlug: string;
        productImage: string | null;
        specsSummary: string;
        unitPrice: number;
        quantity: number;
        totalPrice: number;
        warrantyMonths: number;
      }> = [];

      const touchedProductIds: string[] = [];

      for (const reqItem of requestedItems) {
        const product = await tx.product.findUnique({
          where: { id: reqItem.productId },
          include: {
            brand: true,
            images: {
              orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
              take: 1,
            },
          },
        });

        if (!product || product.status !== ProductStatus.PUBLISHED) {
          throw new Error(
            `${product?.title ?? "Selected smartphone"} is no longer available.`
          );
        }

        touchedProductIds.push(product.id);
        const unitPrice = product.promoPrice ?? product.sellingPrice;

        // Atomically claim exact quantity of AVAILABLE units
        for (let i = 0; i < reqItem.quantity; i++) {
          const candidate = await tx.inventoryUnit.findFirst({
            where: {
              productId: product.id,
              status: InventoryStatus.AVAILABLE,
            },
            orderBy: { createdAt: "asc" },
          });

          if (!candidate) {
            throw new Error(
              `Insufficient stock for ${product.title}. Please refresh your cart.`
            );
          }

          const targetStatus = isCOD
            ? InventoryStatus.SOLD
            : InventoryStatus.RESERVED;

          const claimed = await tx.inventoryUnit.updateMany({
            where: {
              id: candidate.id,
              status: InventoryStatus.AVAILABLE,
            },
            data: {
              status: targetStatus,
              reservedUntil: isCOD ? null : reservationExpiry,
              reservedBySession: isCOD ? null : orderNumber,
              soldAt: isCOD ? new Date() : null,
            },
          });

          if (claimed.count === 0) {
            throw new Error(
              `Concurrent purchase detected for ${product.title}. Please try again.`
            );
          }

          await tx.stockMovement.create({
            data: {
              unitId: candidate.id,
              productId: product.id,
              type: isCOD ? MovementType.SOLD : MovementType.RESERVED,
              previousStatus: InventoryStatus.AVAILABLE,
              newStatus: targetStatus,
              reason: isCOD
                ? `Order ${orderNumber} placed (COD)`
                : `Reserved for checkout ${orderNumber}`,
              performedById: user?.id ?? null,
            },
          });

          subtotal += unitPrice;
          const taxPortion = Math.round(
            unitPrice - unitPrice / (1 + (product.taxRate || 18) / 100)
          );
          totalTax += taxPortion;

          itemRecords.push({
            productId: product.id,
            inventoryUnitId: candidate.id,
            productTitle: product.title,
            productSlug: product.slug,
            productImage: product.images[0]?.url ?? null,
            specsSummary: `${product.ram} • ${product.storage} • ${product.color} (${product.conditionGrade})`,
            unitPrice,
            quantity: 1,
            totalPrice: unitPrice,
            warrantyMonths: product.warrantyMonths,
          });
        }
      }

      // Coupon validation inside transaction
      let discountAmount = 0;
      let appliedCouponCode: string | null = null;
      if (data.couponCode) {
        const coupon = await tx.coupon.findUnique({
          where: { code: data.couponCode },
        });
        const now = new Date();
        if (
          !coupon ||
          !coupon.isActive ||
          (coupon.startsAt && coupon.startsAt > now) ||
          (coupon.expiresAt && coupon.expiresAt < now) ||
          (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) ||
          subtotal < coupon.minOrderAmount
        ) {
          throw new Error("Applied coupon is invalid or no longer eligible.");
        }
        discountAmount =
          coupon.discountType === CouponType.PERCENTAGE
            ? Math.round((subtotal * coupon.discountValue) / 100)
            : coupon.discountValue;
        if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
          discountAmount = coupon.maxDiscount;
        }
        discountAmount = Math.min(discountAmount, subtotal);
        appliedCouponCode = coupon.code;

        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const baseShipping =
        subtotal >= settings.freeShippingAbove ? 0 : settings.shippingFee;
      const codExtra = isCOD ? settings.codFee : 0;
      const shippingFee = baseShipping + codExtra;
      const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          userId: user?.id ?? null,
          subtotal,
          discountAmount,
          couponCode: appliedCouponCode,
          shippingFee,
          taxAmount: totalTax,
          totalAmount,
          shippingName: data.fullName,
          shippingPhone: data.phone,
          shippingEmail: data.email || user?.email || null,
          shippingLine1: data.line1,
          shippingLine2: data.line2 || null,
          shippingCity: data.city,
          shippingState: data.state,
          shippingPincode: data.pincode,
          status: OrderStatus.ORDER_PLACED,
          paymentMethod: data.paymentMethod as PaymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          statusHistory: [
            {
              status: OrderStatus.ORDER_PLACED,
              note: isCOD
                ? "Order placed with Cash on Delivery"
                : "Order initiated; awaiting Razorpay payment confirmation",
              timestamp: new Date().toISOString(),
              by: data.fullName,
            },
          ],
          items: { create: itemRecords },
        },
        include: { items: true },
      });

      if (isCOD) {
        await Promise.all([
          tx.payment.create({
            data: {
              orderId: order.id,
              gateway: "COD",
              amount: totalAmount,
              method: "COD",
              status: "CREATED",
            },
          }),
          tx.delivery.create({
            data: {
              orderId: order.id,
              status: "PENDING",
              estimatedDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
            },
          }),
          tx.customer.update({
            where: { id: customer.id },
            data: {
              totalOrders: { increment: 1 },
              totalSpent: { increment: totalAmount },
              lastPurchaseAt: new Date(),
            },
          }),
          ...itemRecords.map((item) =>
            tx.product.update({
              where: { id: item.productId },
              data: { salesCount: { increment: 1 } },
            })
          ),
          ...(!data.buyNowItem
            ? [
                tx.cartItem.deleteMany({
                  where: user ? { userId: user.id } : { sessionId: cartSid ?? "" },
                }),
              ]
            : []),
        ]);
      }

      return { order, touchedProductIds };
    }, { maxWait: 10000, timeout: 25000 });

    for (const pid of Array.from(new Set(result.touchedProductIds))) {
      await syncProductStockStatus(pid);
    }
    invalidateCatalogCache();

    if (isCOD) {
      await createAdminNotification({
        title: `New COD Order ${result.order.orderNumber}`,
        message: `${data.fullName} placed a COD order worth ₹${result.order.totalAmount.toLocaleString("en-IN")}.`,
        type: "ORDER",
        link: `/admin/orders/${result.order.id}`,
      });

      return NextResponse.json({
        order: result.order,
        paymentRequired: false,
      });
    }

    // Online payment via Razorpay
    const rzpOrder = await createRazorpayOrder({
      amountInPaise: result.order.totalAmount * 100,
      receipt: result.order.orderNumber,
      notes: {
        orderId: result.order.id,
        orderNumber: result.order.orderNumber,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: result.order.id,
        gateway: "RAZORPAY",
        gatewayOrderId: rzpOrder.id,
        amount: result.order.totalAmount,
        method: data.paymentMethod,
        status: "CREATED",
      },
    });

    return NextResponse.json({
      order: result.order,
      paymentRequired: true,
      razorpay: {
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to complete checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
