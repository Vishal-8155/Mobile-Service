import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";

const completeSchema = z.object({
  decision: z.enum(["COMPLETE", "REJECT"]).default("COMPLETE"),
  note: z.string().trim().max(300).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      sellerId: true,
      productId: true,
      productTitle: true,
      buyerTotal: true,
      sellerPayout: true,
      returnStatus: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.returnStatus !== "PICKED_UP") {
    return NextResponse.json(
      { error: "Order return must be in PICKED_UP state to complete" },
      { status: 409 }
    );
  }

  const isComplete = parsed.data.decision === "COMPLETE";
  const nextReturnStatus = isComplete ? "COMPLETED" : "REJECTED";
  const actor = auth.user.name;

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: order.id, returnStatus: "PICKED_UP" },
      data: {
        returnStatus: nextReturnStatus,
        returnReviewedAt: new Date(),
        returnReviewedBy: actor,
      },
    });
    if (claimed.count !== 1) {
      throw new Error("CONFLICT");
    }

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: isComplete ? "RETURN_COMPLETED" : "RETURN_REJECTED_AT_QC",
        message: isComplete
          ? `Return completed by ${actor}. Buyer refund & seller clawback recorded.`
          : `Return rejected after QC by ${actor}. ${parsed.data.note || ""}`.trim(),
        actorName: actor,
      },
    });

    if (isComplete) {
      await tx.sellerPayout.updateMany({
        where: { orderId: order.id, status: { in: ["HELD", "READY"] } },
        data: {
          status: "CLAWED_BACK",
          note: `Clawed back on completed return (${order.orderNumber})`,
        },
      });

      await tx.ledgerEntry.createMany({
        data: [
          {
            orderId: order.id,
            userId: order.buyerId,
            entryType: "RETURN_BUYER_REFUND",
            direction: "CREDIT",
            amountPaise: order.buyerTotal * 100,
            note: `Refund for completed return ${order.orderNumber}`,
          },
          {
            orderId: order.id,
            userId: order.sellerId,
            entryType: "RETURN_SELLER_CLAWBACK",
            direction: "DEBIT",
            amountPaise: order.sellerPayout * 100,
            note: `Seller payout clawback for return ${order.orderNumber}`,
          },
        ],
      });

      if (order.productId) {
        await tx.product.updateMany({
          where: { id: order.productId },
          data: { status: "ARCHIVED" },
        });
      }
    }
  });

  await prisma.notification.create({
    data: {
      userId: order.buyerId,
      title: isComplete ? "Return Completed & Refund Approved" : "Return Rejected After Inspection",
      message: isComplete
        ? `Your return for ${order.orderNumber} (${order.productTitle}) is completed.`
        : `Your return for ${order.orderNumber} (${order.productTitle}) was rejected after inspection.`,
      link: `/orders/${order.id}`,
    },
  });

  return NextResponse.json({ returnStatus: nextReturnStatus });
}
