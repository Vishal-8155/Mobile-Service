import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { assertPortalPageEnabled, isAdminRole, requirePageUser } from "@/backend/lib/auth";
import { WelcomeGate } from "@/frontend/components/WelcomeGate";

export const metadata: Metadata = {
  title: "Welcome",
};

export default async function WelcomePage() {
  assertPortalPageEnabled("user");
  const user = await requirePageUser();

  if (isAdminRole(user.accountType)) {
    redirect("/admin");
  }
  if (user.acceptedTermsAt) {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <WelcomeGate ownerName={user.name} shopName={user.shopName} />
      </div>
    </div>
  );
}
