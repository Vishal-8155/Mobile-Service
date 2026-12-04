import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";

export async function POST(req: Request) {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  let body: { accepted?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (body.accepted !== true) {
    return NextResponse.json(
      { error: "Please accept the Privacy Policy and Terms to continue." },
      { status: 400 }
    );
  }

  if (!auth.user.acceptedTermsAt) {
    await prisma.user.update({
      where: { id: auth.user.id },
      data: { acceptedTermsAt: new Date() },
    });
  }

  return NextResponse.json({ ok: true });
}
