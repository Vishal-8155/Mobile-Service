import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { assertPortalPageEnabled, getCurrentUser } from "@/backend/lib/auth";
import { LoginForm } from "@/frontend/components/LoginForm";
import { TradeWordmark } from "@/frontend/components/TradeWordmark";

export const metadata: Metadata = {
  title: "Delivery Partner Sign In",
};

export default async function DeliveryLoginPage() {
  assertPortalPageEnabled("delivery");
  const user = await getCurrentUser("delivery");
  if (user?.accountType === "DELIVERY") {
    redirect("/delivery");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 text-zinc-900">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/trade-icon.jpg"
            alt="TRADe"
            className="h-12 w-12 rounded-2xl object-cover"
          />
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
            <TradeWordmark />{" "}
            <span className="text-sm font-medium text-zinc-500">Delivery</span>
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Delivery Partner Portal • Sign in with Admin credentials
          </p>
        </div>

        <LoginForm portal="delivery" />
      </div>
    </div>
  );
}
