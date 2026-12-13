import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  assertPortalPageEnabled,
  getCurrentUser,
  isAdminRole,
} from "@/backend/lib/auth";
import { LoginForm } from "@/frontend/components/LoginForm";

export const metadata: Metadata = {
  title: "Company Shop Sign In",
};

export default async function ShopLoginPage() {
  assertPortalPageEnabled("shop");
  const user = await getCurrentUser("shop");
  if (user && isAdminRole(user.accountType)) {
    redirect("/shop");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            TRAD<span className="text-[#0142FC]">e</span>{" "}
            <span className="text-sm font-medium text-emerald-700">Company Shop</span>
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500">
            Admin & Super Admin Storefront & Pickup OTP Console
          </p>
        </div>

        <LoginForm portal="shop" />

        <p className="mt-6 text-center text-xs text-zinc-500">
          By signing in, you agree to our Privacy Policy and Terms of Service.
        </p>
      </div>
    </div>
  );
}
