import Link from "next/link";
import {
  KeyRound,
  Monitor,
  PlusCircle,
  ShoppingBag,
  User,
  Shield,
} from "lucide-react";
import { isAdminRole, type CurrentUser } from "@/backend/lib/auth";
import { LogoutButton } from "./LogoutButton";
import { NotificationBell } from "./NotificationBell";

export async function AppHeader({ user }: { user: CurrentUser }) {
  const needsPinSetup =
    user.accountType === "USER" && !user.hasPortalPin;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      {needsPinSetup && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
          <Link
            href="/account#portal-pin"
            className="inline-flex items-center gap-1.5 underline decoration-amber-400 underline-offset-2 hover:text-amber-950"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-600" />
            <strong>Action Required:</strong> Set up your Portal PIN to secure switching, selling, and buying.
          </Link>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/mobiles"
            prefetch
            className="text-xl font-bold tracking-tight text-zinc-900"
          >
            TRAD<span className="text-[#0142FC]">e</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              href="/mobiles"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            >
              <ShoppingBag className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Buy Mobiles
            </Link>
            <Link
              href="/sell"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            >
              <PlusCircle className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Sell Phone
            </Link>
            <Link
              href="/account"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            >
              <User className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Profile
            </Link>
            <Link
              href="/"
              prefetch
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Monitor className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Customer View
            </Link>
            {isAdminRole(user.accountType) && (
              <Link
                href="/admin"
                prefetch
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
              >
                <Shield className="h-4 w-4" strokeWidth={1.5} />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <NotificationBell />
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
        <Link href="/" prefetch className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
          Display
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
