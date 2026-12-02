import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getCartSessionId,
  getCurrentUser,
  getOrCreateCartSessionId,
} from "@/lib/auth";
import { InventoryStatus, ProductStatus } from "@prisma/client";
import { getAvailableCountMap, releaseExpiredReservations } from "@/lib/inventory";
import { getBusinessSettings } from "@/lib/settings";

async function loadCartResponse(userId: string | null, sessionId: string | null) {
  await releaseExpiredReservations();
  if (!userId && !sessionId) {
    return {
      items: [],
      summary: { subtotal: 0, shippingFee: 0, total: 0, itemCount: 0, freeShippingAbove: 10000 },
    };
  }

  const where = userId ? { userId } : { sessionId: sessionId! };
  const items = await prisma.cartItem.findMany({
    where,
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          title: true,
          ram: true,
          storage: true,
          color: true,
          conditionGrade: true,
          mrp: true,
          sellingPrice: true,
          promoPrice: true,
          status: true,
          warrantyMonths: true,
          brand: { select: { name: true, slug: true } },
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            take: 1,
            select: { url: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const stockMap = await getAvailableCountMap(items.map((i) => i.productId));
  const settings = await getBusinessSettings();

  const normalized = items.map((item) => {
    const unitPrice = item.product.promoPrice ?? item.product.sellingPrice;
    const availableStock =
      item.product.status === ProductStatus.PUBLISHED
        ? stockMap.get(item.productId) ?? 0
        : 0;
    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      availableStock,
      unitPrice,
      lineTotal: unitPrice * item.quantity,
      product: item.product,
    };
  });

  const subtotal = normalized.reduce((acc, i) => acc + i.lineTotal, 0);
  const itemCount = normalized.reduce((acc, i) => acc + i.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= settings.freeShippingAbove
      ? 0
      : settings.shippingFee;

  return {
    items: normalized,
    summary: {
      subtotal,
      shippingFee,
      total: subtotal + shippingFee,
      itemCount,
      freeShippingAbove: settings.freeShippingAbove,
    },
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();
    const cart = await loadCartResponse(user?.id ?? null, sessionId);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return NextResponse.json({ error: "Failed to load cart" }, { status: 500 });
  }
}

const addCartSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(10).default(1),
});

export async function POST(req: NextRequest) {
  try {
    await releaseExpiredReservations();
    const body = await req.json();
    const parsed = addCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { productId, quantity } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, status: true, title: true },
    });

    if (!product || product.status !== ProductStatus.PUBLISHED) {
      return NextResponse.json(
        { error: "This smartphone is currently unavailable." },
        { status: 400 }
      );
    }

    const available = await prisma.inventoryUnit.count({
      where: { productId, status: InventoryStatus.AVAILABLE },
    });

    const user = await getCurrentUser();
    const sessionId = user ? null : await getOrCreateCartSessionId();

    const existing = await prisma.cartItem.findFirst({
      where: user ? { userId: user.id, productId } : { sessionId: sessionId!, productId },
    });

    const targetQty = (existing?.quantity ?? 0) + quantity;
    if (targetQty > available) {
      return NextResponse.json(
        {
          error:
            available === 0
              ? "Sorry, this device just went out of stock."
              : `Only ${available} unit(s) available in stock for ${product.title}.`,
        },
        { status: 400 }
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: targetQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          userId: user?.id ?? null,
          sessionId: sessionId ?? null,
          productId,
          quantity,
        },
      });
    }

    const cart = await loadCartResponse(user?.id ?? null, sessionId);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("POST /api/cart error:", err);
    return NextResponse.json({ error: "Failed to add to cart" }, { status: 500 });
  }
}

const patchCartSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(10),
});

export async function PATCH(req: NextRequest) {
  try {
    await releaseExpiredReservations();
    const body = await req.json();
    const parsed = patchCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quantity" }, { status: 400 });
    }

    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();
    const item = await prisma.cartItem.findUnique({
      where: { id: parsed.data.itemId },
    });

    if (
      !item ||
      (user && item.userId !== user.id) ||
      (!user && item.sessionId !== sessionId)
    ) {
      return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
    }

    if (parsed.data.quantity === 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const available = await prisma.inventoryUnit.count({
        where: { productId: item.productId, status: InventoryStatus.AVAILABLE },
      });
      if (parsed.data.quantity > available) {
        return NextResponse.json(
          { error: `Only ${available} unit(s) currently available in stock.` },
          { status: 400 }
        );
      }
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { quantity: parsed.data.quantity },
      });
    }

    const cart = await loadCartResponse(user?.id ?? null, sessionId);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("PATCH /api/cart error:", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();
    const itemId = req.nextUrl.searchParams.get("itemId");

    if (itemId) {
      await prisma.cartItem.deleteMany({
        where: user
          ? { id: itemId, userId: user.id }
          : { id: itemId, sessionId: sessionId ?? "" },
      });
    } else {
      await prisma.cartItem.deleteMany({
        where: user ? { userId: user.id } : { sessionId: sessionId ?? "" },
      });
    }

    const cart = await loadCartResponse(user?.id ?? null, sessionId);
    return NextResponse.json(cart);
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
