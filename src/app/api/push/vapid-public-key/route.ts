import { NextResponse } from "next/server";
import { getVapidPublicKey, isPushConfigured } from "@/backend/lib/push";

export async function GET() {
  const publicKey = getVapidPublicKey();
  return NextResponse.json({
    enabled: isPushConfigured(),
    publicKey,
  });
}
