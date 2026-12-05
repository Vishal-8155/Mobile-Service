import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";

const locationSchema = z.object({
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

export async function PATCH(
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

  const parsed = locationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid location data" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.accountType !== "USER") {
    return NextResponse.json({ error: "Shop owner not found" }, { status: 404 });
  }

  const data = parsed.data;
  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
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
      address: true,
      googleMapsUrl: true,
      latitude: true,
      longitude: true,
    },
  });

  return NextResponse.json({ user: updated });
}
