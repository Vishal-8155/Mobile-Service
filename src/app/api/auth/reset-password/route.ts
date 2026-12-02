import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/integrations";
import { checkRateLimit } from "@/lib/rate-limit";

const requestSchema = z.object({
  email: z.string().email().toLowerCase(),
});

const confirmSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `reset:${ip}`,
      limit: 8,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many password reset requests. Wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();

    if (body.token && body.newPassword) {
      const parsed = confirmSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid input" },
          { status: 400 }
        );
      }

      const record = await prisma.passwordResetToken.findUnique({
        where: { token: parsed.data.token },
        include: { user: { select: { accountType: true } } },
      });
      if (!record || record.used || record.expiresAt < new Date()) {
        return NextResponse.json(
          { error: "Reset token is invalid or has expired." },
          { status: 400 }
        );
      }

      if (record.user.accountType === "OWNER" && parsed.data.newPassword.length < 10) {
        return NextResponse.json(
          { error: "Owner password must be at least 10 characters." },
          { status: 400 }
        );
      }

      const passwordHash = await hashPassword(parsed.data.newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: record.userId },
          data: {
            passwordHash,
            tokenVersion: { increment: 1 },
          },
        }),
        prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { used: true },
        }),
      ]);

      return NextResponse.json({
        message: "Password has been reset successfully. You can now log in.",
      });
    }

    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (!user || user.accountType !== "CUSTOMER") {
      // Never generate/expose reset tokens for Owner/Employee over unauthenticated public endpoints
      return NextResponse.json({
        message:
          "If a customer account exists for that email, reset instructions will be dispatched when SMTP email is configured.",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 1000 * 60 * 30),
      },
    });

    return NextResponse.json({
      message: isEmailConfigured()
        ? "Password reset link has been sent to your email."
        : "SMTP email is not configured yet. Please configure SMTP credentials in .env to deliver reset emails securely.",
      emailConfigured: isEmailConfigured(),
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { error: "Unable to process password reset." },
      { status: 500 }
    );
  }
}
