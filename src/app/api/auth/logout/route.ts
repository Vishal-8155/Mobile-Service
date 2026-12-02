import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearSessionCookie } from "@/lib/auth";
import { createClient as createSupabaseServerClient } from "@/utils/supabase/server";

export async function POST() {
  await clearSessionCookie();
  try {
    const cookieStore = await cookies();
    const supabase = createSupabaseServerClient(cookieStore);
    await supabase.auth.signOut();
  } catch {
    // ignore if no active Supabase OAuth session
  }
  return NextResponse.json({ ok: true });
}
