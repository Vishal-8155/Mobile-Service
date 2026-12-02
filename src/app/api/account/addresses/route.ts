import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

const addressSchema = z.object({
  label: z.string().min(1).max(30).default("Home"),
  fullName: z.string().min(2).max(80),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  line1: z.string().min(5).max(200),
  line2: z.string().max(150).optional().or(z.literal("")),
  landmark: z.string().max(100).optional().or(z.literal("")),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().regex(/^\d{6}$/),
  isDefault: z.boolean().optional(),
});

async function ensureCustomerId(userId: string, name: string, email: string, phone: string | null) {
  let customer = await prisma.customer.findUnique({ where: { userId } });
  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        userId,
        name,
        email,
        phone: phone || `999${Date.now().toString().slice(-7)}`,
      },
    });
  }
  return customer.id;
}

export async function GET() {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const customerId =
    user.customerId ??
    (await ensureCustomerId(user.id, user.name, user.email, user.phone));

  const addresses = await prisma.address.findMany({
    where: { customerId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid address" },
      { status: 400 }
    );
  }

  const customerId =
    user.customerId ??
    (await ensureCustomerId(user.id, user.name, user.email, user.phone));

  if (parsed.data.isDefault) {
    await prisma.address.updateMany({
      where: { customerId },
      data: { isDefault: false },
    });
  }

  const address = await prisma.address.create({
    data: {
      customerId,
      ...parsed.data,
      line2: parsed.data.line2 || null,
      landmark: parsed.data.landmark || null,
      isDefault: parsed.data.isDefault ?? false,
    },
  });

  return NextResponse.json({ address }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { user, errorResponse } = await requireUser();
  if (errorResponse || !user) return errorResponse!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id || !user.customerId) {
    return NextResponse.json({ error: "Address ID required" }, { status: 400 });
  }

  await prisma.address.deleteMany({
    where: { id, customerId: user.customerId },
  });

  return NextResponse.json({ ok: true });
}
