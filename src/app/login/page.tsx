import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(isAdminRole(user.accountType) ? "/admin" : "/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/trade-icon.png"
            alt="TRADe"
            className="h-12 w-12 object-contain"
          />
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
            TRAD<span className="text-[#0142FC]">e</span>
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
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
