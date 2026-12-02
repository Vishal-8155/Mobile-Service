import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  getCartSessionId,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `register:${ip}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, phone, password } = parsed.data;

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email or mobile number already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          phone,
          passwordHash,
          accountType: "CUSTOMER",
          isActive: true,
        },
      });

      const existingCustomer = await tx.customer.findUnique({
        where: { phone },
      });

      if (existingCustomer && !existingCustomer.userId) {
        await tx.customer.update({
          where: { id: existingCustomer.id },
          data: {
            userId: createdUser.id,
            name,
            email,
          },
        });
      } else if (!existingCustomer) {
        await tx.customer.create({
          data: {
            userId: createdUser.id,
            name,
            phone,
            email,
          },
        });
      }

      return createdUser;
    });

    // Merge guest cart if present
    const cartSid = await getCartSessionId();
    if (cartSid) {
      await prisma.cartItem.updateMany({
        where: { sessionId: cartSid, userId: null },
        data: { userId: user.id },
      });
    }

    const token = await createSessionToken({
      sub: user.id,
      accountType: user.accountType,
      tokenVersion: user.tokenVersion,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          accountType: user.accountType,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to create account right now." },
      { status: 500 }
    );
  }
}
