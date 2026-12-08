import Link from "next/link";
import {
  BarChart3,
  LayoutDashboard,
  Users,
  Smartphone,
  Package,
  Truck,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import type { CurrentUser } from "@/backend/lib/auth";
import { LogoutButton } from "../LogoutButton";

export function AdminShell({
  user,
  activePath,
  children,
}: {
  user: CurrentUser;
  activePath:
    | "/admin"
    | "/admin/users"
    | "/admin/delivery"
    | "/admin/listings"
    | "/admin/orders"
    | "/admin/tracking"
    | "/admin/reports"
    | "/admin/super-admins";
  children: React.ReactNode;
}) {
  const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/users", label: "Shop Owners", icon: Users },
    { href: "/admin/delivery", label: "Delivery", icon: Truck },
    { href: "/admin/listings", label: "Listings", icon: Smartphone },
    { href: "/admin/orders", label: "Orders", icon: Package },
    ...(user.accountType === "OWNER"
      ? [
          { href: "/admin/reports", label: "Reports", icon: BarChart3 },
          { href: "/admin/super-admins", label: "Admins", icon: ShieldCheck },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-5">
            <Link
              href="/admin"
              prefetch
              className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-900"
            >
              <span>
                TRAD<span className="text-[#0142FC]">e</span>
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                {user.accountType === "OWNER" ? "Super Admin" : "Admin"}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  activePath === item.href ||
                  (item.href === "/admin/orders" &&
                    activePath === "/admin/tracking");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-emerald-600 text-white"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              prefetch
              className="hidden items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 sm:inline-flex"
            >
              Marketplace
              <ExternalLink className="h-3 w-3" />
            </Link>
            <span className="hidden text-xs font-medium text-zinc-600 sm:inline">
              {user.name} (@{user.username})
            </span>
            <LogoutButton redirectTo="/admin/login" />
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto border-t border-zinc-100 px-4 py-2 lg:hidden">
          {navItems.map((item) => {
            const active =
              activePath === item.href ||
              (item.href === "/admin/orders" &&
                activePath === "/admin/tracking");
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
