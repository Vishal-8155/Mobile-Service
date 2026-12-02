import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isSupabaseStorageConfigured } from "@/lib/integrations";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      supabaseStorage: isSupabaseStorageConfigured(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Healthcheck DB error:", err);
    return NextResponse.json(
      { status: "error", database: "unreachable" },
      { status: 500 }
    );
  }
}
