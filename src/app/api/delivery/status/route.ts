import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireDeliveryApi } from "@/backend/lib/auth";

const statusSchema = z.object({
  isOnline: z.boolean(),
});

export async function POST(req: Request) {
  const auth = await requireDeliveryApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "isOnline boolean is required" },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: { isOnline: parsed.data.isOnline },
    select: { isOnline: true },
  });

  return NextResponse.json({ ok: true, isOnline: updated.isOnline });
}
