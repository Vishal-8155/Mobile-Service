import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi } from "@/backend/lib/auth";
import { encryptOtp } from "@/backend/lib/security";

const pinSchema = z.object({
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, "Portal PIN must be 4 to 6 digits"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = pinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid PIN" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, accountType: true },
  });
  if (!target || target.accountType !== "USER") {
    return NextResponse.json({ error: "Shop owner not found" }, { status: 404 });
  }

  const { pin } = parsed.data;
  const portalPinHash = await hashPassword(pin);
  await prisma.user.update({
    where: { id: target.id },
    data: {
      portalPinHash,
      portalPinEnc: encryptOtp(pin),
    },
  });

  return NextResponse.json({ ok: true, pin });
}
