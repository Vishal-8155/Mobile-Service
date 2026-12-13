import { NextResponse } from "next/server";
import { clearSessionCookie, type AuthPortal } from "@/backend/lib/auth";

export async function POST(req: Request) {
  let portal: AuthPortal | undefined;
  try {
    const body = await req.json();
    if (
      body?.portal === "user" ||
      body?.portal === "admin" ||
      body?.portal === "delivery" ||
      body?.portal === "shop"
    ) {
      portal = body.portal;
    }
  } catch {
    // No body -> clear all portal cookies
  }
  await clearSessionCookie(portal);
  return NextResponse.json({ ok: true });
}
