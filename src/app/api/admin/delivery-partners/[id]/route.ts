import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";
import { logAdminAction } from "@/backend/lib/admin-audit";

const updatePartnerSchema = z.object({
  name: z.string().trim().min(2, "Partner name is required").max(80).optional(),
  phone: z.string().trim().min(8, "Phone number is required").max(20).optional(),
  altPhone: z.string().trim().max(20).optional().nullable(),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal(""))
    .nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  livePhoto: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.accountType !== "DELIVERY") {
    return NextResponse.json(
      { error: "Delivery partner not found" },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updatePartnerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid rider update data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.phone && data.phone !== target.phone) {
    const dupPhone = await prisma.user.findFirst({
      where: { id: { not: target.id }, phone: data.phone },
      select: { id: true },
    });
    if (dupPhone) {
      return NextResponse.json(
        { error: "Phone number is already used by another account" },
        { status: 409 }
      );
    }
  }

  const normalizedEmail =
    data.email === undefined
      ? undefined
      : data.email && data.email.trim().length > 0
        ? data.email.trim().toLowerCase()
        : null;
  if (normalizedEmail && normalizedEmail !== target.email) {
    const dupEmail = await prisma.user.findFirst({
      where: { id: { not: target.id }, email: normalizedEmail },
      select: { id: true },
    });
    if (dupEmail) {
      return NextResponse.json(
        { error: "Email is already used by another account" },
        { status: 409 }
      );
    }
  }

  const deactivating = data.isActive === false && target.isActive;

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.altPhone !== undefined ? { altPhone: data.altPhone?.trim() || null } : {}),
      ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
      ...(data.address !== undefined ? { address: data.address?.trim() || null } : {}),
      ...(data.bloodGroup !== undefined ? { bloodGroup: data.bloodGroup?.trim() || null } : {}),
      ...(data.livePhoto !== undefined ? { livePhoto: data.livePhoto?.trim() || null } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(deactivating ? { tokenVersion: { increment: 1 } } : {}),
    },
    select: {
      id: true,
      name: true,
      username: true,
      phone: true,
      altPhone: true,
      email: true,
      address: true,
      bloodGroup: true,
      livePhoto: true,
      isActive: true,
      isOnline: true,
    },
  });

  await logAdminAction({
    actorId: auth.user.id,
    actorName: auth.user.name,
    actorRole: auth.user.accountType,
    action: "DELIVERY_PARTNER_UPDATED",
    targetType: "User",
    targetId: target.id,
    req,
  });

  return NextResponse.json({ partner: updated });
}
