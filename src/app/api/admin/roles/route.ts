import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { invalidateAuthCache, requirePermission } from "@/lib/auth";
import { ALL_PERMISSION_ITEMS, PERMISSIONS } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ROLES);
  if (errorResponse || !user) return errorResponse!;

  const roles = await prisma.role.findMany({
    include: { _count: { select: { employees: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    roles,
    permissionCatalog: ALL_PERMISSION_ITEMS,
  });
}

const createRoleSchema = z.object({
  displayName: z.string().min(2).max(60),
  description: z.string().max(300).optional().nullable(),
  permissions: z.array(z.string()).default([]),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ROLES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = createRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid role data" },
      { status: 400 }
    );
  }

  const name = parsed.data.displayName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  const existing = await prisma.role.findUnique({ where: { name } });
  if (existing) {
    return NextResponse.json({ error: "A role with this name already exists." }, { status: 409 });
  }

  const role = await prisma.role.create({
    data: {
      name,
      displayName: parsed.data.displayName,
      description: parsed.data.description || null,
      isSystem: false,
      permissions: parsed.data.permissions,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ROLE_CREATED",
    entityType: "ROLE",
    entityId: role.id,
    summary: `Created custom role "${role.displayName}"`,
  });

  return NextResponse.json({ role }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_ROLES);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const { id, displayName, description, permissions } = body as {
    id: string;
    displayName?: string;
    description?: string;
    permissions?: string[];
  };

  if (!id) {
    return NextResponse.json({ error: "Role ID required" }, { status: 400 });
  }

  const role = await prisma.role.update({
    where: { id },
    data: {
      ...(displayName !== undefined && { displayName }),
      ...(description !== undefined && { description }),
      ...(Array.isArray(permissions) && { permissions }),
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "ROLE_UPDATED",
    entityType: "ROLE",
    entityId: role.id,
    summary: `Updated permissions for role "${role.displayName}"`,
  });

  invalidateAuthCache();
  return NextResponse.json({ role });
}
