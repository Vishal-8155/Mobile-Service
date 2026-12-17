import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireAdminApi, verifyPassword } from "@/backend/lib/auth";
import { generatePersonalisedPassword } from "@/backend/lib/security";
import {
  SUBSCRIPTION_DAYS,
  SUBSCRIPTION_PRICE,
  effectiveSubscriptionStatus,
} from "@/backend/lib/subscription";
import { subscriptionExpiry } from "@/backend/lib/time";
import {
  isValidAadhaar,
  isValidGstin,
  isValidHttpUrl,
  isValidIndianMobile,
  isValidPan,
  isValidPersonOrShopName,
  maskAadhaar,
  normalizeIndianMobile,
} from "@/backend/lib/validation";
import { notifyWelcomeCourier } from "@/backend/lib/courier";

const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Shop owner name is required")
    .max(80)
    .refine(isValidPersonOrShopName, "Enter a valid shop owner name"),
  shopName: z
    .string()
    .trim()
    .min(2, "Shop name is required")
    .max(100)
    .refine(isValidPersonOrShopName, "Enter a valid shop name"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^$|^[a-z0-9_]{3,30}$/,
      "User ID must be 3-30 chars (lowercase letters, numbers, underscore)"
    )
    .optional(),
  password: z
    .string()
    .trim()
    .refine(
      (val) => !val || val.length >= 6,
      "Password must be at least 6 characters"
    )
    .optional(),
  phone: z
    .string()
    .trim()
    .transform(normalizeIndianMobile)
    .refine(isValidIndianMobile, "Enter a valid 10-digit mobile number (starting with 6-9)"),
  email: z.string().trim().email("Enter a valid Gmail/email").optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().nullable(),
  addressLine1: z.string().trim().max(150).optional().nullable(),
  addressLine2: z.string().trim().max(150).optional().nullable(),
  googleMapsUrl: z
    .string()
    .trim()
    .refine(
      (val) => !val || isValidHttpUrl(val),
      "Enter a valid Google Maps URL"
    )
    .optional()
    .or(z.literal("")),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  gstNumber: z
    .string()
    .trim()
    .refine(isValidGstin, "Enter a valid 15-character GSTIN (e.g. 27AABCU9603R1ZM)")
    .optional()
    .nullable(),
  idProof: z
    .string()
    .trim()
    .max(50)
    .refine(
      (val) => !/^\d{4}[\s-]?\d{4}[\s-]?\d{4}$/.test(val),
      "Do not store unmasked 12-digit Aadhaar numbers; mask first 8 digits or use PAN/GSTIN."
    )
    .optional()
    .nullable(),
  idProofPhoto: z.string().trim().optional().nullable(),
  aadhaarNumber: z
    .string()
    .trim()
    .refine(isValidAadhaar, "Enter a valid 12-digit Aadhaar number")
    .transform(maskAadhaar),
  aadhaarPhoto: z.string().trim().min(1, "Aadhaar card photo is required"),
  panNumber: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(isValidPan, "Enter a valid 10-character PAN number (e.g. ABCDE1234F)"),
  panPhoto: z.string().trim().min(1, "PAN card photo is required"),
  licenseNumber: z.string().trim().max(60).optional().nullable(),
  licensePhoto: z.string().trim().min(1, "Shop license photo is required"),
  qcFrontPhoto: z.string().trim().optional().nullable(),
  shopBackPhoto: z.string().trim().optional().nullable(),
  innerPhoto: z.string().trim().optional().nullable(),
  shopPhoto: z.string().trim().optional().nullable(),
  cashAdminPhone: z
    .string()
    .trim()
    .transform(normalizeIndianMobile)
    .refine(
      isValidIndianMobile,
      "Enter a valid 10-digit collecting admin mobile number"
    ),
  cashPin: z.string().trim().min(4, "Cash verification PIN is required").max(64),
  amount: z.coerce.number().int().min(0).max(100000).optional(),
  startDate: z.string().optional(),
});

async function generatePersonalisedUsername(
  ownerName: string,
  shopName: string
): Promise<string> {
  const ownerParts = ownerName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const shopParts = shopName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base =
    ownerParts.length >= 2
      ? `${ownerParts[0]}_${ownerParts[ownerParts.length - 1]}`
      : `${ownerParts[0] || "owner"}_${shopParts[0] || "shop"}`;

  base = base.replace(/[^a-z0-9_]/g, "").slice(0, 24);
  if (base.length < 3) base = "shop_owner";

  const exactExists = await prisma.user.findUnique({ where: { username: base } });
  if (!exactExists) return base;

  for (let i = 0; i < 10; i++) {
    const suffix = crypto.randomInt(10, 100);
    const candidate = `${base.slice(0, 26)}_${suffix}`;
    const exists = await prisma.user.findUnique({ where: { username: candidate } });
    if (!exists) return candidate;
  }

  return `${base.slice(0, 22)}_${Date.now().toString().slice(-4)}`;
}

function safePinEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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
      email: true,
      phone: true,
      address: true,
      googleMapsUrl: true,
      gstNumber: true,
      idProof: true,
      idProofPhoto: true,
      qcFrontPhoto: true,
      shopBackPhoto: true,
      innerPhoto: true,
      shopPhoto: true,
      cashAdminPhone: true,
      cashVerifiedAt: true,
      acceptedTermsAt: true,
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
  const adminRecord = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { passwordHash: true, cashPinHash: true },
  });

  const envPin = process.env.ADMIN_CASH_PIN?.trim();
  const matchesEnvPin = envPin ? safePinEqual(data.cashPin, envPin) : false;
  const matchesCashPin = adminRecord?.cashPinHash
    ? await verifyPassword(data.cashPin, adminRecord.cashPinHash)
    : false;
  const matchesAdminPassword = adminRecord
    ? await verifyPassword(data.cashPin, adminRecord.passwordHash)
    : false;

  if (!matchesEnvPin && !matchesCashPin && !matchesAdminPassword) {
    return NextResponse.json(
      { error: "Invalid cash verification PIN or admin password" },
      { status: 403 }
    );
  }

  const phone = data.phone.trim();
  const existingPhone = await prisma.user.findUnique({ where: { phone } });
  if (existingPhone) {
    return NextResponse.json(
      { error: "Phone number is already registered" },
      { status: 409 }
    );
  }

  const email = data.email && data.email.length > 0 ? data.email.toLowerCase() : null;
  if (email) {
    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json(
        { error: "Gmail / email is already registered" },
        { status: 409 }
      );
    }
  }
  const googleMapsUrl =
    data.googleMapsUrl && data.googleMapsUrl.length > 0
      ? data.googleMapsUrl
      : null;

  const finalUsername =
    data.username && data.username.length > 0
      ? data.username
      : await generatePersonalisedUsername(data.name, data.shopName);

  const existingUsername = await prisma.user.findUnique({
    where: { username: finalUsername },
  });
  if (existingUsername) {
    return NextResponse.json(
      { error: "User ID is already taken" },
      { status: 409 }
    );
  }

  const generatedPassword =
    data.password && data.password.length > 0
      ? null
      : generatePersonalisedPassword(data.name, data.shopName);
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
  const amount = data.amount ?? 0;
  const now = new Date();

  const resolvedAddress =
    data.address?.trim() ||
    [data.addressLine1?.trim(), data.addressLine2?.trim()].filter(Boolean).join(", ") ||
    null;

  const created = await prisma.user.create({
    data: {
      name: data.name,
      shopName: data.shopName,
      username: finalUsername,
      email,
      phone,
      address: resolvedAddress,
      googleMapsUrl,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      gstNumber: data.gstNumber || null,
      idProof: data.idProof || null,
      idProofPhoto: data.idProofPhoto || null,
      aadhaarNumber: data.aadhaarNumber,
      aadhaarPhoto: data.aadhaarPhoto,
      panNumber: data.panNumber,
      panPhoto: data.panPhoto,
      licenseNumber: data.licenseNumber || null,
      licensePhoto: data.licensePhoto,
      qcFrontPhoto: data.qcFrontPhoto || null,
      shopBackPhoto: data.shopBackPhoto || null,
      innerPhoto: data.innerPhoto || null,
      shopPhoto: data.shopPhoto || null,
      cashAdminPhone: data.cashAdminPhone,
      cashVerifiedAt: now,
      acceptedTermsAt: null,
      passwordHash,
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
              note:
                amount === 0
                  ? `1st Month Free Trial activated by ${auth.user.username}`
                  : `Cash verified by ${auth.user.username} (${data.cashAdminPhone})`,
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
      email: true,
      isActive: true,
      subscription: true,
    },
  });

  notifyWelcomeCourier({
    recipient: {
      id: created.id,
      name: created.name,
      email: created.email,
      phone: created.phone,
      shopName: created.shopName,
      username: created.username,
      accountType: "USER",
    },
    role: "SHOP",
    planSummary:
      amount === 0
        ? `1st Month FREE Trial (${SUBSCRIPTION_DAYS} days)`
        : `₹${amount} (${SUBSCRIPTION_DAYS} days)`,
  });

  return NextResponse.json(
    {
      user: created,
      generatedUsername: finalUsername,
      generatedPassword: rawPassword,
    },
    { status: 201 }
  );
}
