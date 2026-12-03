import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requirePageUser } from "@/lib/auth";
import { WelcomeGate } from "@/components/WelcomeGate";

export const metadata: Metadata = {
  title: "Welcome",
};

export default async function WelcomePage() {
  const user = await requirePageUser();

  if (isAdminRole(user.accountType)) {
    redirect("/admin");
  }
  if (user.acceptedTermsAt) {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/trade-icon.png"
            alt="TRADe"
            className="h-9 w-9 object-contain"
          />
          <span className="text-xl font-semibold tracking-tight text-zinc-900">
            TRAD<span className="text-[#0142FC]">e</span>
          </span>
        </div>

        <WelcomeGate ownerName={user.name} shopName={user.shopName} />
      </div>
    </div>
  );
}
