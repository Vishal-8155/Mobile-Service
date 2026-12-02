import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, invalidateAuthCache, requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { generateCode } from "@/lib/format";
import { logActivity } from "@/lib/activity";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_EMPLOYEES);
  if (errorResponse || !user) return errorResponse!;

  const [owners, employees, roles] = await Promise.all([
    prisma.user.findMany({
      where: { accountType: "OWNER" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.employee.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
          },
        },
        role: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.role.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  return NextResponse.json({ owners, employees, roles });
}

const createEmployeeSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().toLowerCase(),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  roleId: z.string().min(1),
  department: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  extraPermissions: z.array(z.string()).default([]),
  revokedPermissions: z.array(z.string()).default([]),
  notes: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_EMPLOYEES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = createEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid employee data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const targetRole = await prisma.role.findUnique({ where: { id: d.roleId } });
  if (!targetRole) {
    return NextResponse.json({ error: "Selected role not found." }, { status: 400 });
  }
  if (targetRole.name === "SUPER_ADMIN" && user.accountType !== "OWNER") {
    return NextResponse.json(
      { error: "Only a Business Owner can assign the Super Admin role." },
      { status: 403 }
    );
  }
  if (user.accountType !== "OWNER") {
    const unauthorizedExtra = d.extraPermissions.some(
      (p) => !user.permissions.includes(p as never)
    );
    if (unauthorizedExtra) {
      return NextResponse.json(
        { error: "Cannot grant permissions you do not hold." },
        { status: 403 }
      );
    }
  }

  const conflict = await prisma.user.findFirst({
    where: { OR: [{ email: d.email }, { phone: d.phone }] },
  });
  if (conflict) {
    return NextResponse.json(
      { error: "An account with this email or mobile number already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(d.password);

  const created = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: d.name,
        email: d.email,
        phone: d.phone,
        passwordHash,
        accountType: "EMPLOYEE",
        isActive: true,
      },
    });
    const emp = await tx.employee.create({
      data: {
        userId: newUser.id,
        roleId: d.roleId,
        employeeCode: generateCode("EMP"),
        department: d.department || null,
        designation: d.designation || null,
        extraPermissions: d.extraPermissions,
        revokedPermissions: d.revokedPermissions,
        notes: d.notes || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
        role: true,
      },
    });
    return emp;
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "EMPLOYEE_CREATED",
    entityType: "EMPLOYEE",
    entityId: created.id,
    summary: `Added employee ${created.user.name} (${created.role.displayName})`,
  });

  return NextResponse.json({ employee: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_EMPLOYEES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { employeeId, action } = body;
  if (!employeeId) {
    return NextResponse.json({ error: "employeeId required" }, { status: 400 });
  }

  const existing = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { user: true, role: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  // Only an OWNER can edit a SUPER_ADMIN employee
  if (existing.role.name === "SUPER_ADMIN" && user.accountType !== "OWNER") {
    return NextResponse.json(
      { error: "Only a Business Owner can modify a Super Admin account." },
      { status: 403 }
    );
  }

  if (action === "RESET_PASSWORD") {
    if (!body.newPassword || String(body.newPassword).length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }
    const passwordHash = await hashPassword(String(body.newPassword));
    await prisma.user.update({
      where: { id: existing.userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    await logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.roleDisplayName ?? user.accountType,
      action: "EMPLOYEE_ACCESS_RESET",
      entityType: "EMPLOYEE",
      entityId: existing.id,
      summary: `Reset password and revoked active sessions for ${existing.user.name}`,
    });
    invalidateAuthCache();
    return NextResponse.json({ ok: true });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.isActive !== undefined && {
          isActive: Boolean(body.isActive),
          tokenVersion: { increment: 1 },
        }),
      },
    });
    return tx.employee.update({
      where: { id: employeeId },
      data: {
        ...(body.roleId !== undefined && { roleId: body.roleId }),
        ...(body.department !== undefined && { department: body.department }),
        ...(body.designation !== undefined && { designation: body.designation }),
        ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
        ...(Array.isArray(body.extraPermissions) && {
          extraPermissions: body.extraPermissions,
        }),
        ...(Array.isArray(body.revokedPermissions) && {
          revokedPermissions: body.revokedPermissions,
        }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
        role: true,
      },
    });
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "EMPLOYEE_UPDATED",
    entityType: "EMPLOYEE",
    entityId: updated.id,
    summary: `Updated employee ${updated.user.name} (${updated.role.displayName})`,
  });

  invalidateAuthCache();
  return NextResponse.json({ employee: updated });
}
