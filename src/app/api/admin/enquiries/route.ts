import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { EnquirySource, EnquiryStatus } from "@prisma/client";
import { generateCode, maskEmail, maskPhone } from "@/lib/format";
import { logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ENQUIRIES);
  if (errorResponse || !user) return errorResponse!;

  const canSeePhones = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );
  const statusParam = req.nextUrl.searchParams.get("status");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {};
  if (statusParam && statusParam !== "ALL") {
    where.status = statusParam as EnquiryStatus;
  }
  if (q) {
    where.OR = [
      { enquiryNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { interestedModel: { contains: q, mode: "insensitive" } },
      ...(canSeePhones ? [{ phone: { contains: q } }] : []),
    ];
  }

  const [enquiries, employees, statusCounts] = await Promise.all([
    prisma.enquiry.findMany({
      where,
      include: {
        product: { select: { id: true, title: true, slug: true, sellingPrice: true } },
        assignedTo: { include: { user: { select: { name: true } } } },
        followUps: { orderBy: { createdAt: "desc" }, take: 3 },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.employee.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } }, role: { select: { displayName: true } } },
    }),
    prisma.enquiry.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const totalCount = statusCounts.reduce((a, b) => a + b._count._all, 0);
  const convertedCount =
    statusCounts.find((s) => s.status === EnquiryStatus.CONVERTED)?._count._all ?? 0;

  return NextResponse.json({
    enquiries: enquiries.map((e) => ({
      ...e,
      phone: canSeePhones ? e.phone : maskPhone(e.phone),
      email: canSeePhones ? e.email : maskEmail(e.email),
    })),
    employees: employees.map((e) => ({
      id: e.id,
      name: e.user.name,
      role: e.role.displayName,
    })),
    stats: {
      totalCount,
      convertedCount,
      conversionRate: totalCount > 0 ? Math.round((convertedCount / totalCount) * 100) : 0,
      byStatus: statusCounts.reduce<Record<string, number>>((acc, s) => {
        acc[s.status] = s._count._all;
        return acc;
      }, {}),
    },
  });
}

const createEnquirySchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  email: z.string().email().optional().or(z.literal("")),
  interestedModel: z.string().optional(),
  productId: z.string().optional(),
  message: z.string().min(2),
  source: z
    .enum(["CONTACT_FORM", "PRODUCT_PAGE", "WHATSAPP", "PHONE_CALL", "WEBSITE_CHAT"])
    .default("PHONE_CALL"),
  assignedToId: z.string().optional(),
  followUpDate: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ENQUIRIES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = createEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid enquiry data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const customer = await prisma.customer.upsert({
    where: { phone: d.phone },
    update: {},
    create: { name: d.customerName, phone: d.phone, email: d.email || null },
  });

  const enquiry = await prisma.enquiry.create({
    data: {
      enquiryNumber: generateCode("ENQ"),
      customerName: d.customerName,
      phone: d.phone,
      email: d.email || null,
      interestedModel: d.interestedModel || null,
      productId: d.productId || null,
      customerId: customer.id,
      message: d.message,
      source: d.source as EnquirySource,
      assignedToId: d.assignedToId || user.employeeId || null,
      followUpDate: d.followUpDate ? new Date(d.followUpDate) : null,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ENQUIRY_CREATED",
    entityType: "ENQUIRY",
    entityId: enquiry.id,
    summary: `Created lead ${enquiry.enquiryNumber} (${d.source})`,
  });

  return NextResponse.json({ enquiry }, { status: 201 });
}
