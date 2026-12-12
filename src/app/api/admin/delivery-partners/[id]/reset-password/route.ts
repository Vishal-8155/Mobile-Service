import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi } from "@/backend/lib/auth";
import { logAdminAction } from "@/backend/lib/admin-audit";
import { generatePersonalisedPassword } from "@/backend/lib/security";

const resetSchema = z.object({
  password: z.string().trim().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid password reset request" },
      { status: 400 }
    );
  }

  const partner = await prisma.user.findUnique({ where: { id } });
  if (!partner || partner.accountType !== "DELIVERY") {
    return NextResponse.json(
      { error: "Delivery partner not found" },
      { status: 404 }
    );
  }

  const rawPassword =
    parsed.data.password && parsed.data.password.length >= 6
      ? parsed.data.password
      : generatePersonalisedPassword(partner.name, "TRADe Delivery");

  const passwordHash = await hashPassword(rawPassword);

  await prisma.user.update({
    where: { id: partner.id },
    data: {
      passwordHash,
      tokenVersion: { increment: 1 },
    },
  });

  await logAdminAction({
    actorId: auth.user.id,
    actorName: auth.user.name,
    actorRole: auth.user.accountType,
    action: "DELIVERY_PARTNER_PASSWORD_RESET",
    targetType: "User",
    targetId: partner.id,
    req,
  });

  return NextResponse.json({
    username: partner.username,
    password: rawPassword,
  });
}
