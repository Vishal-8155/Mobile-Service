import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";
import { syncCourierProfileAsync } from "@/backend/lib/courier";

const updateEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
});

export async function PATCH(req: Request) {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email" },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const duplicate = await prisma.user.findFirst({
    where: {
      email: normalizedEmail,
      id: { not: auth.user.id },
    },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json(
      { error: "This email is already used by another shop account" },
      { status: 409 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: { email: normalizedEmail },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      shopName: true,
      username: true,
      accountType: true,
    },
  });

  syncCourierProfileAsync(updated);

  return NextResponse.json({ ok: true, email: updated.email });
}
