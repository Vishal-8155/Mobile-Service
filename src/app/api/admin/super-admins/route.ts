import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword, requireOwnerApi } from "@/backend/lib/auth";
import { encryptOtp, generateSecurePassword, safeDecryptOtp } from "@/backend/lib/security";

const createSuperAdminSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9_]{3,30}$/,
      "Username must be 3-30 chars (lowercase letters, numbers, underscore)"
    ),
  password: z.string().trim().optional(),
});

const toggleSuperAdminSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

const changePasswordSchema = z.object({
  action: z.literal("change_password"),
  id: z.string().min(1),
  password: z.string().trim().min(6, "Password must be at least 6 characters").max(64),
});

export async function GET() {
  const auth = await requireOwnerApi();
  if (auth.error) return auth.error;

  const [owners, admins] = await Promise.all([
    prisma.user.findMany({
      where: { accountType: "OWNER" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        username: true,
        passwordEnc: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    }),
    prisma.user.findMany({
      where: { accountType: "SUPER_ADMIN" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        passwordEnc: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    owners: owners.map(({ passwordEnc, ...rest }) => ({
      ...rest,
      password: safeDecryptOtp(passwordEnc),
    })),
    admins: admins.map(({ passwordEnc, ...rest }) => ({
      ...rest,
      password: safeDecryptOtp(passwordEnc),
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireOwnerApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createSuperAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.user.findUnique({
    where: { username: data.username },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Username is already taken" },
      { status: 409 }
    );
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

  const created = await prisma.user.create({
    data: {
      name: data.name,
      shopName: "TRADe Operations",
      username: data.username,
      passwordHash,
      passwordEnc: encryptOtp(rawPassword),
      accountType: "SUPER_ADMIN",
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      username: true,
      isActive: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    {
      admin: created,
      ...(generatedPassword ? { generatedPassword } : {}),
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const auth = await requireOwnerApi();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pwdParsed = changePasswordSchema.safeParse(body);
  if (pwdParsed.success) {
    const target = await prisma.user.findUnique({ where: { id: pwdParsed.data.id } });
    if (
      !target ||
      (target.accountType !== "OWNER" && target.accountType !== "SUPER_ADMIN")
    ) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    const passwordHash = await hashPassword(pwdParsed.data.password);
    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash,
        passwordEnc: encryptOtp(pwdParsed.data.password),
      },
    });
    return NextResponse.json({ ok: true, password: pwdParsed.data.password });
  }

  const parsed = toggleSuperAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: parsed.data.id } });
  if (!target || target.accountType !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Admin not found" }, { status: 404 });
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
