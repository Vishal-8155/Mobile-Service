import Link from "next/link";
import { PackageCheck, Truck, User } from "lucide-react";
import type { CurrentUser } from "@/backend/lib/auth";
import { LogoutButton } from "../LogoutButton";
import { NotificationBell } from "../NotificationBell";
import { TradeWordmark } from "../TradeWordmark";

export function DeliveryShell({
  user,
  activePath,
  children,
}: {
  user: CurrentUser;
  activePath: "/delivery" | "/delivery/profile";
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/delivery"
              prefetch
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900"
            >
              <span>
                <TradeWordmark />
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                <Truck className="h-3 w-3" />
                Delivery
              </span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              <Link
                href="/delivery"
                prefetch
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  activePath === "/delivery"
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Assigned Deliveries
              </Link>
              <Link
                href="/delivery/profile"
                prefetch
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  activePath === "/delivery/profile"
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Profile
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="hidden text-xs font-medium text-zinc-600 sm:inline">
              {user.name}
            </span>
            <LogoutButton redirectTo="/delivery/login" />
          </div>
        </div>

        <div className="flex items-center justify-around border-t border-zinc-100 px-2 py-1.5 sm:hidden">
          <Link
            href="/delivery"
            prefetch
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              activePath === "/delivery"
                ? "bg-emerald-50 text-emerald-700"
                : "text-zinc-700"
            }`}
          >
            Deliveries
          </Link>
          <Link
            href="/delivery/profile"
            prefetch
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              activePath === "/delivery/profile"
                ? "bg-emerald-50 text-emerald-700"
                : "text-zinc-700"
            }`}
          >
            Profile
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
