import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { EnquiryStatus } from "@prisma/client";
import { maskEmail, maskPhone } from "@/lib/format";
import { logActivity } from "@/lib/activity";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ENQUIRIES);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const canSeePhones = hasPermission(
    user.permissions,
    user.accountType,
    PERMISSIONS.VIEW_CUSTOMER_PHONES
  );

  const [enquiry, employees] = await Promise.all([
    prisma.enquiry.findUnique({
      where: { id },
      include: {
        product: { select: { id: true, title: true, slug: true, sellingPrice: true } },
        assignedTo: { include: { user: { select: { name: true } } } },
        followUps: {
          orderBy: { createdAt: "desc" },
          include: { employee: { include: { user: { select: { name: true } } } } },
        },
      },
    }),
    prisma.employee.findMany({
      where: { isActive: true },
      include: { user: { select: { name: true } }, role: { select: { displayName: true } } },
    }),
  ]);

  if (!enquiry) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  return NextResponse.json({
    enquiry: {
      ...enquiry,
      phone: canSeePhones ? enquiry.phone : maskPhone(enquiry.phone),
      email: canSeePhones ? enquiry.email : maskEmail(enquiry.email),
    },
    employees: employees.map((e) => ({
      id: e.id,
      name: e.user.name,
      role: e.role.displayName,
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ENQUIRIES);
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const existing = await prisma.enquiry.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  const body = await req.json();

  const updated = await prisma.$transaction(async (tx) => {
    const enq = await tx.enquiry.update({
      where: { id },
      data: {
        ...(body.status && { status: body.status as EnquiryStatus }),
        ...(body.assignedToId !== undefined && {
          assignedToId: body.assignedToId || null,
        }),
        ...(body.followUpDate !== undefined && {
          followUpDate: body.followUpDate ? new Date(body.followUpDate) : null,
        }),
        ...(body.internalNotes !== undefined && { internalNotes: body.internalNotes }),
      },
    });

    if (body.followUpNote && typeof body.followUpNote === "string" && body.followUpNote.trim()) {
      await tx.enquiryFollowUp.create({
        data: {
          enquiryId: id,
          employeeId: user.employeeId || null,
          note: body.followUpNote.trim(),
          nextFollowUpAt: body.followUpDate ? new Date(body.followUpDate) : null,
          statusAtTime: (body.status as EnquiryStatus) || enq.status,
        },
      });
    }

    return enq;
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ENQUIRY_UPDATED",
    entityType: "ENQUIRY",
    entityId: id,
    summary: `Updated enquiry ${existing.enquiryNumber} (${existing.status} → ${updated.status})`,
  });

  return NextResponse.json({ enquiry: updated });
}
