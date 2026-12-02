import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { maskEmail, maskPhone } from "@/lib/format";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_CUSTOMERS);
  if (errorResponse || !user) return errorResponse!;

  const canSeePhones = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            ...(canSeePhones
              ? [
                  { phone: { contains: q } },
                  { email: { contains: q, mode: "insensitive" as const } },
                ]
              : []),
          ],
        }
      : undefined,
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, orderNumber: true, totalAmount: true, status: true, createdAt: true },
      },
      enquiries: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, enquiryNumber: true, interestedModel: true, status: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return NextResponse.json({
    customers: customers.map((c) => ({
      ...c,
      phone: canSeePhones ? c.phone : maskPhone(c.phone),
      email: canSeePhones ? c.email : maskEmail(c.email),
    })),
    canSeePhones,
  });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_CUSTOMERS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { customerId, notes, tags } = body as {
    customerId: string;
    notes?: string;
    tags?: string[];
  };

  if (!customerId) {
    return NextResponse.json({ error: "customerId required" }, { status: 400 });
  }

  const updated = await prisma.customer.update({
    where: { id: customerId },
    data: {
      ...(notes !== undefined && { notes }),
      ...(tags !== undefined && { tags }),
    },
  });

  return NextResponse.json({ customer: updated });
}
