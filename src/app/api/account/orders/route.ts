import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { userId: user.id },
        ...(user.customerId ? [{ customerId: user.customerId }] : []),
      ],
    },
    include: {
      items: true,
      delivery: true,
      returns: true,
      refunds: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}
