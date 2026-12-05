import Link from "next/link";
import {
  KeyRound,
  Monitor,
  PlusCircle,
  Search,
  ShoppingBag,
  User,
  Shield,
} from "lucide-react";
import { isAdminRole, type CurrentUser } from "@/backend/lib/auth";
import { NotificationBell } from "./NotificationBell";
import { ProfileAvatarMenu } from "./ProfileAvatarMenu";

export async function AppHeader({
  user,
  searchQuery = "",
  searchAction = "/mobiles",
}: {
  user: CurrentUser;
  searchQuery?: string;
  searchAction?: string;
}) {
  const needsPinSetup =
    user.accountType === "USER" && !user.hasPortalPin;
  const admin = isAdminRole(user.accountType);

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

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/mobiles"
            className="shrink-0 text-xl font-bold tracking-tight text-zinc-900"
          >
            TRAD<span className="text-[#0142FC]">e</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link
              href="/mobiles"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 lg:text-sm"
            >
              <ShoppingBag className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Buy Mobiles
            </Link>
            <Link
              href="/sell"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 lg:text-sm"
            >
              <PlusCircle className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Sell Phone
            </Link>
            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 lg:text-sm"
            >
              <User className="h-4 w-4 text-zinc-500" strokeWidth={1.5} />
              Profile
            </Link>
            {admin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50 lg:text-sm"
              >
                <Shield className="h-4 w-4" strokeWidth={1.5} />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <form
          method="GET"
          action={searchAction}
          className="hidden max-w-xs flex-1 items-center lg:flex"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              name="q"
              defaultValue={searchQuery}
              placeholder="Search mobile, brand, model, 128GB, 8GB..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </form>

        {/* Right side: Notification Bell -> Customer View (desktop/tablet) -> Profile Avatar */}
        <div className="flex shrink-0 items-center gap-2.5">
          <NotificationBell />
          <Link
            href="/"
            className="hidden items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 md:inline-flex"
          >
            <Monitor className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.75} />
            Customer View
          </Link>
          <ProfileAvatarMenu
            name={user.name}
            shopName={user.shopName}
            username={user.username}
            isAdmin={admin}
          />
        </div>
      </div>

      {/* Compact search bar on mobile & tablet */}
      <div className="border-t border-zinc-100 px-4 py-2 lg:hidden">
        <form method="GET" action={searchAction} className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            name="q"
            defaultValue={searchQuery}
            placeholder="Search mobile, brand, model, 128GB, 8GB..."
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </form>
      </div>
    </header>
  );
}
