import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { ensureDefaultRoles, getBusinessSettings } from "@/lib/settings";
import { logActivity } from "@/lib/activity";
import {
  isAllowedOwnerEmail,
  isMatchingOwnerPhone,
  OWNER_ALLOWED_EMAILS,
} from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";

const ownerSetupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().toLowerCase(),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  password: z
    .string()
    .min(10, "Owner password must be at least 10 characters")
    .max(100)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
      "Owner password must include uppercase, lowercase, and a number"
    ),
});

export async function GET() {
  const owners = await prisma.user.findMany({
    where: { accountType: "OWNER" },
    select: { email: true },
    orderBy: { createdAt: "asc" },
  });

  const registeredEmails = new Set(owners.map((o) => o.email.toLowerCase()));
  const pendingEmails = OWNER_ALLOWED_EMAILS.filter(
    (e) => !registeredEmails.has(e)
  );

  return NextResponse.json({
    ownerCount: owners.length,
    maxOwners: 2,
    canSetupMore: owners.length < 2 && pendingEmails.length > 0,
    setupCompleted: owners.length >= 2 || pendingEmails.length === 0,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `setup-owner:${ip}`,
      limit: 8,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many setup attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = ownerSetupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, phone, password } = parsed.data;

    // Strict allowlist: ONLY the two designated business owner emails & mobile numbers are permitted
    if (!isAllowedOwnerEmail(email)) {
      return NextResponse.json(
        {
          error:
            "Unauthorized email. Only the designated business owner emails are permitted for owner onboarding.",
        },
        { status: 403 }
      );
    }

    if (!isMatchingOwnerPhone(email, phone)) {
      return NextResponse.json(
        {
          error:
            "Mobile number does not match the authorized owner record for this email.",
        },
        { status: 403 }
      );
    }

    const existingOwners = await prisma.user.count({
      where: { accountType: "OWNER" },
    });

    if (existingOwners >= 2) {
      return NextResponse.json(
        {
          error:
            "Both authorized business owner accounts have already been registered. Owner onboarding is permanently locked.",
        },
        { status: 403 }
      );
    }

    const conflict = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "This owner email or mobile number is already registered." },
        { status: 409 }
      );
    }

    await ensureDefaultRoles();
    await getBusinessSettings();

    const passwordHash = await hashPassword(password);

    const owner = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        accountType: "OWNER",
        isActive: true,
      },
    });

    await logActivity({
      actorId: owner.id,
      actorName: owner.name,
      actorRole: "OWNER",
      action: "OWNER_REGISTERED",
      entityType: "USER",
      entityId: owner.id,
      summary: `Authorized owner ${owner.email} completed onboarding (#${existingOwners + 1}/2)`,
      ipAddress: ip,
    });

    const token = await createSessionToken({
      sub: owner.id,
      accountType: "OWNER",
      tokenVersion: owner.tokenVersion,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        owner: {
          id: owner.id,
          name: owner.name,
          email: owner.email,
          ownerNumber: existingOwners + 1,
        },
        remainingOwnerSlots: 2 - (existingOwners + 1),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Owner setup error:", err);
    return NextResponse.json(
      { error: "Failed to register owner account." },
      { status: 500 }
    );
  }
}
