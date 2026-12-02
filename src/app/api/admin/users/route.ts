import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdminApi } from "@/lib/auth";
import { encryptOtp, generateSecurePassword } from "@/lib/security";
import {
  SUBSCRIPTION_DAYS,
  SUBSCRIPTION_PRICE,
  effectiveSubscriptionStatus,
} from "@/lib/subscription";
import { subscriptionExpiry } from "@/lib/time";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  shopName: z.string().trim().min(2, "Shop name is required").max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^$|^[a-z0-9_]{3,30}$/,
      "Username must be 3-30 chars (lowercase letters, numbers, underscore)"
    )
    .optional(),
  password: z.string().trim().optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  gstNumber: z.string().trim().max(30).optional().nullable(),
  idProof: z.string().trim().max(50).optional().nullable(),
  qcFrontPhoto: z.string().trim().optional().nullable(),
  innerPhoto: z.string().trim().optional().nullable(),
  shopPhoto: z.string().trim().optional().nullable(),
  amount: z.coerce.number().int().min(0).optional(),
  startDate: z.string().optional(),
});

async function generateUniqueUsername(name: string): Promise<string> {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 12) || "shop";
  for (let i = 0; i < 10; i++) {
    const digits = crypto.randomInt(1000, 10000);
    const candidate = `${base}${digits}`;
    const exists = await prisma.user.findUnique({ where: { username: candidate } });
    if (!exists) return candidate;
  }
  return `${base}${Date.now().toString().slice(-5)}`;
}

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  const users = await prisma.user.findMany({
    where: { accountType: "USER" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      shopName: true,
      username: true,
      phone: true,
      address: true,
      gstNumber: true,
      idProof: true,
      qcFrontPhoto: true,
      innerPhoto: true,
      shopPhoto: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      subscription: true,
      _count: {
        select: {
          products: true,
          purchases: true,
          sales: true,
        },
      },
    },
  });

  const enriched = users.map((u) => ({
    ...u,
    subscription: u.subscription
      ? {
          ...u.subscription,
          effectiveStatus: effectiveSubscriptionStatus(u.subscription),
        }
      : null,
  }));

  return NextResponse.json({ users: enriched });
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

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phone = data.phone && data.phone.length > 0 ? data.phone : null;

  const finalUsername =
    data.username && data.username.length > 0
      ? data.username
      : await generateUniqueUsername(data.name);

  const existingUsername = await prisma.user.findUnique({
    where: { username: finalUsername },
  });
  if (existingUsername) {
    return NextResponse.json(
      { error: "Username is already taken" },
      { status: 409 }
    );
  }

  if (phone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone } });
    if (existingPhone) {
      return NextResponse.json(
        { error: "Phone number is already registered" },
        { status: 409 }
      );
    }
  }

  const generatedPassword =
    data.password && data.password.length > 0
      ? null
      : generateSecurePassword(12);
  const rawPassword =
    data.password && data.password.length > 0
      ? data.password
      : generatedPassword!;

  if (rawPassword.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters" },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(rawPassword);
  const start = data.startDate ? new Date(data.startDate) : new Date();
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const expiry = subscriptionExpiry(validStart, SUBSCRIPTION_DAYS);
  const amount = data.amount ?? SUBSCRIPTION_PRICE;

  const created = await prisma.user.create({
    data: {
      name: data.name,
      shopName: data.shopName,
      username: finalUsername,
      phone,
      address: data.address || null,
      gstNumber: data.gstNumber || null,
      idProof: data.idProof || null,
      qcFrontPhoto: data.qcFrontPhoto || null,
      innerPhoto: data.innerPhoto || null,
      shopPhoto: data.shopPhoto || null,
      passwordHash,
      passwordEnc: encryptOtp(rawPassword),
      accountType: "USER",
      isActive: true,
      subscription: {
        create: {
          amount,
          startDate: validStart,
          expiryDate: expiry,
          status: "ACTIVE",
          renewals: {
            create: {
              amount,
              startDate: validStart,
              expiryDate: expiry,
              note: `Created by ${auth.user.username}`,
            },
          },
        },
      },
    },
    select: {
      id: true,
      name: true,
      shopName: true,
      username: true,
      phone: true,
      isActive: true,
      subscription: true,
    },
  });

  return NextResponse.json(
    {
      user: created,
      ...(generatedPassword ? { generatedPassword } : {}),
    },
    { status: 201 }
  );
}
