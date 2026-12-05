import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi } from "@/backend/lib/auth";
import {
  encryptOtp,
  generateSecurePassword,
  safeDecryptOtp,
} from "@/backend/lib/security";

const createPartnerSchema = z.object({
  name: z.string().trim().min(2, "Partner name is required").max(80),
  phone: z.string().trim().min(8, "Phone number is required").max(20),
  altPhone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  bloodGroup: z.string().trim().max(10).optional().or(z.literal("")),
  livePhoto: z.string().trim().optional().or(z.literal("")),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^$|^[a-z0-9_]{3,30}$/, "Invalid username")
    .optional(),
  password: z.string().trim().optional(),
});

const toggleSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const partners = await prisma.user.findMany({
    where: { accountType: "DELIVERY" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      username: true,
      phone: true,
      altPhone: true,
      email: true,
      address: true,
      bloodGroup: true,
      livePhoto: true,
      passwordEnc: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      _count: { select: { assignedDeliveries: true } },
    },
  });

  return NextResponse.json({
    partners: partners.map(({ passwordEnc, ...rest }) => ({
      ...rest,
      password: safeDecryptOtp(passwordEnc),
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createPartnerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existingPhone = await prisma.user.findUnique({
    where: { phone: data.phone },
  });
  if (existingPhone) {
    return NextResponse.json(
      { error: "Phone number is already registered" },
      { status: 409 }
    );
  }

  const base =
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 10) || "rider";
  const finalUsername =
    data.username && data.username.length > 0
      ? data.username
      : `del_${base}_${crypto.randomInt(100, 999)}`;

  const existingUser = await prisma.user.findUnique({
    where: { username: finalUsername },
  });
  if (existingUser) {
    return NextResponse.json(
      { error: "Username already exists" },
      { status: 409 }
    );
  }

  const rawPassword =
    data.password && data.password.length >= 6
      ? data.password
      : generateSecurePassword(10);
  const passwordHash = await hashPassword(rawPassword);

  const created = await prisma.user.create({
    data: {
      name: data.name,
      shopName: "TRADe Delivery",
      username: finalUsername,
      phone: data.phone,
      altPhone: data.altPhone?.trim() || null,
      email: data.email?.trim() ? data.email.trim().toLowerCase() : null,
      address: data.address?.trim() || null,
      bloodGroup: data.bloodGroup?.trim() || null,
      livePhoto: data.livePhoto?.trim() || null,
      passwordHash,
      passwordEnc: encryptOtp(rawPassword),
      accountType: "DELIVERY",
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      username: true,
      phone: true,
      isActive: true,
    },
  });

  return NextResponse.json(
    { partner: created, password: rawPassword },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: parsed.data.id } });
  if (!target || target.accountType !== "DELIVERY") {
    return NextResponse.json(
      { error: "Delivery partner not found" },
      { status: 404 }
    );
  }

  await prisma.user.update({
    where: { id: target.id },
    data: {
      isActive: parsed.data.isActive,
      ...(parsed.data.isActive ? {} : { tokenVersion: { increment: 1 } }),
    },
  });

  return NextResponse.json({ ok: true });
}
