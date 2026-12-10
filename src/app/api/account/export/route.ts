import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";

export async function GET() {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  const [profile, orders, consentLogs] = await Promise.all([
    prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        name: true,
        shopName: true,
        username: true,
        email: true,
        phone: true,
        address: true,
        gstNumber: true,
        accountType: true,
        acceptedTermsAt: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      where: { OR: [{ buyerId: auth.user.id }, { sellerId: auth.user.id }] },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        orderNumber: true,
        productTitle: true,
        price: true,
        buyerTotal: true,
        sellerPayout: true,
        status: true,
        returnStatus: true,
        createdAt: true,
      },
    }),
    prisma.consentLog.findMany({
      where: { userId: auth.user.id },
      orderBy: { acceptedAt: "desc" },
      select: {
        docType: true,
        docVersion: true,
        acceptedAt: true,
      },
    }),
  ]);

  return NextResponse.json(
    { exportedAt: new Date().toISOString(), profile, orders, consentLogs },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
