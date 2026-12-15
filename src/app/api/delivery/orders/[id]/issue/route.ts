import { NextResponse } from "next/server";
import { z } from "zod";
import type { DeliveryIssueStage } from "@prisma/client";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";
import { canTransitionOrder } from "@/backend/lib/order-ledger";
import { getAdminOrderUrl, notifyAccountAlertCourier } from "@/backend/lib/courier";

const ISSUE_TYPES = [
  "SHOP_CLOSED",
  "CUSTOMER_UNAVAILABLE",
  "WRONG_ADDRESS",
  "DEVICE_MISMATCH",
  "DEVICE_DAMAGED",
  "OTP_ISSUE",
  "OTHER",
] as const;

const issueSchema = z.object({
  issueType: z.enum(ISSUE_TYPES),
  description: z.string().trim().min(5, "Please describe the delivery issue").max(500),
  markAsFailed: z.boolean().default(false),
});

function inferStage(status: string): DeliveryIssueStage {
  if (status === "COLLECTED") return "TRANSIT";
  if (status === "HANDOVER_PENDING") return "HANDOVER";
  return "PICKUP";
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = issueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid issue report" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isAssignedRider =
    order.deliveryPartnerId === auth.user.id ||
    order.returnDeliveryPartnerId === auth.user.id;
  if (!isAssignedRider) {
    return NextResponse.json(
      { error: "You are not assigned to this delivery" },
      { status: 403 }
    );
  }

  const { issueType, description, markAsFailed } = parsed.data;
  if (markAsFailed) {
    if (
      order.deliveryPartnerId !== auth.user.id ||
      !canTransitionOrder(order.status, "FAILED")
    ) {
      return NextResponse.json(
        { error: `Order in status ${order.status} cannot be marked as Failed` },
        { status: 409 }
      );
    }
  }

  const stage = inferStage(order.status);
  const partnerName = auth.user.name;

  const issue = await prisma.$transaction(async (tx) => {
    const created = await tx.deliveryIssue.create({
      data: {
        orderId: order.id,
        reporterId: auth.user.id,
        stage,
        issueType,
        description,
        markedFailed: markAsFailed,
      },
    });

    if (markAsFailed) {
      await tx.order.updateMany({
        where: {
          id: order.id,
          deliveryPartnerId: auth.user.id,
          status: order.status,
        },
        data: {
          status: "FAILED",
          deliveryFailedAt: new Date(),
          failureReason: `${issueType.replace(/_/g, " ")}: ${description}`.slice(0, 300),
        },
      });
    }

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: markAsFailed ? "DELIVERY_FAILED" : "DELIVERY_ISSUE",
        message: markAsFailed
          ? `Delivery marked Failed by ${partnerName} (${issueType.replace(/_/g, " ")}): ${description}`
          : `Delivery issue reported by ${partnerName} (${issueType.replace(/_/g, " ")}): ${description}`,
        actorName: partnerName,
      },
    });

    return created;
  });

  const admins = await prisma.user.findMany({
    where: { accountType: { in: ["OWNER", "SUPER_ADMIN"] }, isActive: true },
    select: { id: true, name: true, email: true, phone: true, shopName: true },
  });
  if (admins.length > 0) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: markAsFailed
          ? `Delivery Failed — ${order.orderNumber}`
          : `Delivery Issue Reported — ${order.orderNumber}`,
        message: `${partnerName} reported ${issueType.replace(/_/g, " ")} on ${order.productTitle}: ${description}`,
        link: `/admin/orders/${order.id}`,
      })),
    });
    for (const admin of admins) {
      void notifyAccountAlertCourier({
        recipient: admin,
        subjectLine: markAsFailed
          ? `Delivery Failed: ${order.orderNumber}`
          : `Delivery Issue: ${order.orderNumber}`,
        headline: markAsFailed
          ? "Delivery Marked Failed — Action Required"
          : "Delivery Issue Reported by Runner",
        messageBody: `${partnerName} reported ${issueType.replace(/_/g, " ")} on ${order.productTitle} (${order.orderNumber}): ${description}`,
        highlightBox: `Stage: ${stage} • Issue: ${issueType.replace(/_/g, " ")}`,
        ctaLabel: "Inspect Order in Admin",
        ctaUrl: getAdminOrderUrl(order.id),
        idempotencyKey: `delivery-issue-${issue.id}-${admin.id}`,
        tags: ["delivery", markAsFailed ? "failed" : "issue"],
      });
    }
  }

  return NextResponse.json({ issue }, { status: 201 });
}
