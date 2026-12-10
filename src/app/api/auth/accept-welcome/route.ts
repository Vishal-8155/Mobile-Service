import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";
import { requireUserApi } from "@/backend/lib/auth";
import { getClientIp } from "@/backend/lib/security";

const DOC_VERSION = "2026-12-10-draft-1";

export async function POST(req: Request) {
  const auth = await requireUserApi();
  if (auth.error) return auth.error;

  let body: {
    accepted?: boolean;
    acceptedTerms?: boolean;
    acceptedPrivacy?: boolean;
    confirmedAdult18?: boolean;
  } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const termsOk = body.acceptedTerms === true || body.accepted === true;
  const privacyOk = body.acceptedPrivacy === true || body.accepted === true;
  const adultOk = body.confirmedAdult18 === true || body.accepted === true;

  if (!termsOk || !privacyOk || !adultOk) {
    return NextResponse.json(
      { error: "Please accept the Privacy Notice, Terms, and 18+ confirmation to continue." },
      { status: 400 }
    );
  }

  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent")?.slice(0, 250) || null;
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (!auth.user.acceptedTermsAt) {
      await tx.user.update({
        where: { id: auth.user.id },
        data: { acceptedTermsAt: now },
      });
    }
    await tx.consentLog.createMany({
      data: [
        {
          userId: auth.user.id,
          docType: "TERMS",
          docVersion: DOC_VERSION,
          docSha256: crypto.createHash("sha256").update(`TERMS:${DOC_VERSION}`).digest("hex"),
          acceptedAt: now,
          ipAddress,
          userAgent,
        },
        {
          userId: auth.user.id,
          docType: "PRIVACY",
          docVersion: DOC_VERSION,
          docSha256: crypto.createHash("sha256").update(`PRIVACY:${DOC_VERSION}`).digest("hex"),
          acceptedAt: now,
          ipAddress,
          userAgent,
        },
      ],
    });
  });

  return NextResponse.json({ ok: true });
}
