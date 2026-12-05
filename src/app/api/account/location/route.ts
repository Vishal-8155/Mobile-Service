import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";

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

export async function PATCH(req: Request) {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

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

  const data = parsed.data;
  const updated = await prisma.user.update({
    where: { id: auth.user.id },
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
