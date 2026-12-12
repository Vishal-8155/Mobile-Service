import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";
import {
  isValidIndianMobile,
  isValidPersonOrShopName,
  normalizeIndianMobile,
} from "@/backend/lib/validation";

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name is required")
    .max(80)
    .refine(isValidPersonOrShopName, "Enter a valid full name"),
  phone: z
    .string()
    .trim()
    .transform(normalizeIndianMobile)
    .refine(
      isValidIndianMobile,
      "Enter a valid 10-digit mobile number (starting with 6-9)"
    ),
});

export async function PATCH(req: Request) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile data" },
      { status: 400 }
    );
  }

  const existingPhone = await prisma.user.findFirst({
    where: { phone: parsed.data.phone, id: { not: auth.user.id } },
  });
  if (existingPhone) {
    return NextResponse.json(
      { error: "Phone number is already used by another account" },
      { status: 409 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone },
    select: { id: true, name: true, phone: true },
  });

  return NextResponse.json({ user: updated });
}
