import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.VIEW_ACTIVITY_LOGS);
  if (errorResponse || !user) return errorResponse!;

  const entityType = req.nextUrl.searchParams.get("entityType");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const logs = await prisma.activityLog.findMany({
    where: {
      ...(entityType && entityType !== "ALL" ? { entityType } : {}),
      ...(q
        ? {
            OR: [
              { actorName: { contains: q, mode: "insensitive" } },
              { summary: { contains: q, mode: "insensitive" } },
              { action: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json({ logs });
}
