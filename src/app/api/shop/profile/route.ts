import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireShopApi } from "@/backend/lib/auth";
import { ensureCompanyShopUser } from "@/backend/lib/company-shop";
import { isValidIndianMobile, normalizeIndianMobile } from "@/backend/lib/validation";

const profileSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name must be at least 2 characters").max(120),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isValidIndianMobile(v), "Enter a valid 10-digit Indian mobile number")
    .transform((v) => (v ? normalizeIndianMobile(v) : "")),
  address: z.string().trim().max(300).optional().nullable(),
  googleMapsUrl: z
    .string()
    .trim()
    .url("Enter a valid Google Maps URL")
    .optional()
    .or(z.literal("")),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
});

export async function GET() {
  const auth = await requireShopApi();
  if (auth.error) return auth.error;

  const companyShop = await ensureCompanyShopUser();
  return NextResponse.json({ companyShop });
}

export async function PATCH(req: Request) {
  const auth = await requireShopApi();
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
      { error: parsed.error.issues[0]?.message || "Invalid Company Shop profile data" },
      { status: 400 }
    );
  }

  const companyShop = await ensureCompanyShopUser();
  const data = parsed.data;
  const normalizedPhone = data.phone?.trim() || null;

  if (normalizedPhone) {
    const conflict = await prisma.user.findFirst({
      where: {
        phone: normalizedPhone,
        id: { not: companyShop.id },
      },
      select: { id: true },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "This phone number is already used by another account." },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id: companyShop.id },
    data: {
      name: data.shopName,
      shopName: data.shopName,
      phone: normalizedPhone,
      address: data.address?.trim() || null,
      googleMapsUrl: data.googleMapsUrl?.trim() || null,
      latitude:
        typeof data.latitude === "number" && Number.isFinite(data.latitude)
          ? data.latitude
          : null,
      longitude:
        typeof data.longitude === "number" && Number.isFinite(data.longitude)
          ? data.longitude
          : null,
    },
    select: {
      id: true,
      name: true,
      shopName: true,
      username: true,
      phone: true,
      address: true,
      googleMapsUrl: true,
      latitude: true,
      longitude: true,
      isActive: true,
    },
  });

  revalidatePath("/shop");
  revalidatePath("/shop/profile");

  return NextResponse.json({ companyShop: updated });
}
