import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi } from "@/backend/lib/auth";

const setCashPinSchema = z.object({
  cashPin: z
    .string()
    .trim()
    .min(4, "Cash PIN must be at least 4 characters")
    .max(32, "Cash PIN must be at most 32 characters"),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = setCashPinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Cash PIN" },
      { status: 400 }
    );
  }

  const cashPinHash = await hashPassword(parsed.data.cashPin);
  await prisma.user.update({
    where: { id: auth.user.id },
    data: { cashPinHash },
  });

  return NextResponse.json({
    ok: true,
    message: "Admin Cash PIN updated. You can use this PIN immediately for cash verification.",
  });
}
