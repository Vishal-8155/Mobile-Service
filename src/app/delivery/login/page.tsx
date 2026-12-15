import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { assertPortalPageEnabled, getCurrentUser } from "@/backend/lib/auth";
import { LoginBackdrop } from "@/frontend/components/LoginBackdrop";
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
    <LoginBackdrop portal="delivery">
      <div className="mb-6 flex flex-col items-center text-center">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          <TradeWordmark />{" "}
          <span className="text-sm font-medium text-zinc-500">Delivery</span>
        </h1>
        <p className="mt-1.5 text-xs text-zinc-500">
          Delivery Partner Portal • Sign in with your delivery partner credentials
        </p>
      </div>

      <LoginForm portal="delivery" />
    </LoginBackdrop>
  );
}
