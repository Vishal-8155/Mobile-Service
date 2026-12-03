import Link from "next/link";
import { cookies } from "next/headers";
import { PlusCircle, ShoppingBag, User, Shield, Sparkles } from "lucide-react";
import { isAdminRole, type CurrentUser } from "@/lib/auth";
import { LogoutButton } from "./LogoutButton";

export async function AppHeader({ user }: { user: CurrentUser }) {
  const cookieStore = await cookies();
  const isFirstWelcome = cookieStore.get("trade_first_welcome")?.value === "1";

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      {isFirstWelcome && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-center text-xs font-medium text-emerald-800">
          <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              Welcome to TRADe, <strong>{user.shopName}</strong>! Your 30-day shop subscription is active — you can now buy &amp; sell smartphones.
            </span>
          </span>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            prefetch
            className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-900"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/trade-icon.jpg"
              alt="TRADe"
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span>
              TRAD<span className="text-[#0142FC]">e</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              href="/mobiles"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              Buy Mobiles
            </Link>
            <Link
              href="/sell"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <PlusCircle className="h-4 w-4 text-emerald-600" />
              Sell Phone
            </Link>
            <Link
              href="/account"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <User className="h-4 w-4 text-zinc-500" />
              Profile
            </Link>
            {isAdminRole(user.accountType) && (
              <Link
                href="/admin"
                prefetch
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              >
                <Shield className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right md:block">
            <p className="text-xs font-semibold text-zinc-900">{user.shopName}</p>
            <p className="text-[11px] text-zinc-500">@{user.username}</p>
          </div>
          <LogoutButton redirectTo="/login" />
        </div>
      </div>

      <div className="flex items-center justify-around border-t border-zinc-100 px-2 py-1.5 sm:hidden">
        <Link href="/mobiles" prefetch className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
          Buy
        </Link>
        <Link href="/sell" prefetch className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
          Sell
        </Link>
        <Link href="/account" prefetch className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
          Profile
        </Link>
        {isAdminRole(user.accountType) && (
          <Link href="/admin" prefetch className="rounded-lg px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50">
            Admin
          </Link>
        )}
      </div>
    </header>
  );
}
