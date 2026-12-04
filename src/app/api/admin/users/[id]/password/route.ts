import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi } from "@/backend/lib/auth";
import { encryptOtp, generatePersonalisedPassword } from "@/backend/lib/security";

const resetSchema = z.object({
  password: z.string().trim().optional(),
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
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.accountType !== "USER") {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const rawPassword =
    parsed.data.password && parsed.data.password.length >= 6
      ? parsed.data.password
      : generatePersonalisedPassword(user.name, user.shopName);

  const passwordHash = await hashPassword(rawPassword);
  const passwordEnc = encryptOtp(rawPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordEnc,
    },
  });

  return NextResponse.json({ password: rawPassword });
}
