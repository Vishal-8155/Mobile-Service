import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminApi } from "@/backend/lib/auth";

const statusSchema = z.object({
  status: z.enum(["PUBLISHED", "ARCHIVED", "REJECTED"]),
  note: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  if (product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      { error: `Cannot change status of a ${product.status.toLowerCase()} listing` },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.product.update({
    where: { id: product.id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.note !== undefined
        ? { verificationNote: parsed.data.note }
        : {}),
    },
    select: { id: true, status: true },
  });

  const notifTitle =
    parsed.data.status === "PUBLISHED"
      ? "Listing Verified & Live"
      : parsed.data.status === "REJECTED"
        ? "Listing Rejected"
        : "Listing Archived";
  const notifMessage =
    parsed.data.status === "PUBLISHED"
      ? `Your listing "${product.title}" (${product.modelName}) has been verified and is now live.`
      : parsed.data.status === "REJECTED"
        ? `Your listing "${product.title}" was rejected.${parsed.data.note ? ` Reason: ${parsed.data.note}` : ""}`
        : `Your listing "${product.title}" was archived by admin.`;

  await prisma.notification.create({
    data: {
      userId: product.sellerId,
      title: notifTitle,
      message: notifMessage,
      link: "/account",
    },
  });

  return NextResponse.json({ product: updated });
}
