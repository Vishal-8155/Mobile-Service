import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;

export function parseCourierSignatureHeader(
  header: string | null | undefined
): { timestamp: string; signature: string } | null {
  if (!header) return null;
  const parts: Record<string, string> = {};
  for (const part of header.split(",")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key && val) parts[key] = val;
  }
  if (!parts.t || !parts.signature) return null;
  return { timestamp: parts.t, signature: parts.signature };
}

export function verifyCourierWebhookSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string,
  nowMs = Date.now()
): boolean {
  const parsed = parseCourierSignatureHeader(header);
  if (!parsed) return false;

  const ts = Number(parsed.timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowMs - ts) > MAX_SIGNATURE_AGE_MS) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${parsed.timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  const provided = Buffer.from(parsed.signature, "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (provided.length === 0 || provided.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(provided, expected);
}

export async function POST(req: Request) {
  const secret = process.env.COURIER_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "Courier webhook secret is not configured" },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const sigHeader = req.headers.get("courier-signature");
  if (!verifyCourierWebhookSignature(rawBody, sigHeader, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: {
    type?: string;
    data?: {
      id?: string;
      status?: string;
      recipient?: string;
      reason?: string;
      error?: string;
      providers?: Array<{ provider?: string; error?: string }>;
    };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventType = payload.type || "unknown";
  const data = payload.data;
  if (
    eventType === "message:updated" &&
    data?.id &&
    (data.status === "UNDELIVERABLE" || data.status === "UNROUTABLE")
  ) {
    const targetId = `${data.id}:${data.status}`;
    const existing = await prisma.adminAuditLog.findFirst({
      where: { action: "COURIER_DELIVERY_FAILURE", targetId },
      select: { id: true },
    });
    if (!existing) {
      const providerErr = data.providers?.[0]?.error || data.error || data.reason || null;
      await prisma.adminAuditLog.create({
        data: {
          actorId: "system-courier",
          actorName: "Courier Webhook",
          actorRole: "SYSTEM",
          action: "COURIER_DELIVERY_FAILURE",
          targetType: "Notification",
          targetId,
          reason: providerErr ? String(providerErr).slice(0, 240) : data.status,
          metadata: JSON.stringify({
            recipient: data.recipient || null,
            status: data.status,
            reason: data.reason || null,
          }),
        },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
