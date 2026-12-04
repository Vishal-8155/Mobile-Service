import { NextResponse } from "next/server";
import { prisma } from "@/backend/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { ok: true, db: "ok", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json(
      { ok: false, db: "error" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
