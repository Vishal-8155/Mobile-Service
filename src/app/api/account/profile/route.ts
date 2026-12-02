import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      accountType: true,
      createdAt: true,
      customer: {
        select: {
          id: true,
          totalOrders: true,
          totalSpent: true,
          addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
        },
      },
    },
  });

  return NextResponse.json({ profile: fullUser });
}

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
});

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone },
    select: { id: true, name: true, email: true, phone: true },
  });

  if (user.customerId) {
    await prisma.customer.update({
      where: { id: user.customerId },
      data: { name: parsed.data.name, phone: parsed.data.phone },
    });
  }

  return NextResponse.json({ profile: updated });
}
