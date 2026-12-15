import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { assertPortalPageEnabled, getCurrentUser } from "@/backend/lib/auth";
import { LoginForm } from "@/frontend/components/LoginForm";
import { TradeWordmark } from "@/frontend/components/TradeWordmark";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage() {
  assertPortalPageEnabled("user");
  const user = await getCurrentUser();
  if (user && user.accountType === "USER") {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            <TradeWordmark />
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500">
            Shop-owner B2B marketplace
          </p>
        </div>

        <LoginForm portal="user" />

        <p className="mt-6 text-center text-xs text-zinc-500">
          By signing in, you agree to our Privacy Policy and Terms of Service.
        </p>
      </div>
    </div>
  );
}
