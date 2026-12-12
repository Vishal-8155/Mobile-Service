import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { logAdminAction } from "@/backend/lib/admin-audit";

const resolveSchema = z.object({
  status: z.enum(["RESOLVED"]),
  adminNote: z.string().trim().max(500).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const issue = await prisma.deliveryIssue.findUnique({
    where: { id },
    include: {
      order: { select: { id: true, orderNumber: true } },
    },
  });

  if (!issue) {
    return NextResponse.json({ error: "Delivery issue not found" }, { status: 404 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update" }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.deliveryIssue.update({
      where: { id: issue.id },
      data: {
        status: "RESOLVED",
        adminNote: parsed.data.adminNote?.trim() || null,
        resolvedBy: auth.user.name,
        resolvedAt: new Date(),
      },
    });

    await tx.orderEvent.create({
      data: {
        orderId: issue.orderId,
        type: "DELIVERY_ISSUE_RESOLVED",
        message: `Admin resolved reported issue (${issue.issueType.replace(/_/g, " ")}).${
          parsed.data.adminNote?.trim() ? ` Note: ${parsed.data.adminNote.trim()}` : ""
        }`,
        actorName: auth.user.name,
      },
    });

    return res;
  });

  await logAdminAction({
    actorId: auth.user.id,
    actorName: auth.user.name,
    actorRole: auth.user.accountType,
    action: "DELIVERY_ISSUE_RESOLVED",
    targetType: "DeliveryIssue",
    targetId: issue.id,
    req,
  });

  return NextResponse.json({ issue: updated });
}
