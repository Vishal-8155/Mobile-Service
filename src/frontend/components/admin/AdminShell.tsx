import Link from "next/link";
import {
  Activity,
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
import { getMarketplaceUrl } from "@/backend/lib/portal-mode";
import { LogoutButton } from "../LogoutButton";
import { AdminMobileChrome, type AdminNavItem } from "./AdminMobileChrome";
import { TradeWordmark } from "../TradeWordmark";

const ICONS = {
  overview: LayoutDashboard,
  orders: Package,
  users: Users,
  listings: Smartphone,
  delivery: Truck,
  activity: Activity,
  reports: BarChart3,
  admins: ShieldCheck,
};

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
    | "/admin/activity"
    | "/admin/reports"
    | "/admin/super-admins";
  children: React.ReactNode;
}) {
  const marketplaceUrl = getMarketplaceUrl();
  const isExternalMarketplace = /^https?:\/\//i.test(marketplaceUrl);
  const roleLabel = user.accountType === "OWNER" ? "Super Admin" : "Admin";
  const navItems: AdminNavItem[] = [
    { href: "/admin", label: "Overview", iconKey: "overview" },
    { href: "/admin/orders", label: "Orders", iconKey: "orders" },
    { href: "/admin/users", label: "Shop Owners", iconKey: "users" },
    { href: "/admin/listings", label: "Listings", iconKey: "listings" },
    { href: "/admin/delivery", label: "Delivery", iconKey: "delivery" },
    { href: "/admin/activity", label: "Activity", iconKey: "activity" },
    ...(user.accountType === "OWNER"
      ? [
          { href: "/admin/reports", label: "Reports", iconKey: "reports" as const },
          { href: "/admin/super-admins", label: "Admins", iconKey: "admins" as const },
        ]
      : []),
  ];

  const initials = (user.name || user.username || "A")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-zinc-900 lg:flex">
      {/* Desktop Forest-Green Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between bg-[#0A2E23] p-4 text-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="space-y-6">
          <Link href="/admin" prefetch className="flex flex-col gap-2 px-2">
            <span className="text-2xl font-bold tracking-tight text-white">
              <TradeWordmark dark />
            </span>
            <span className="inline-flex w-fit rounded-md bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0A2E23]">
              {roleLabel}
            </span>
          </Link>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = ICONS[item.iconKey];
              const active =
                activePath === item.href ||
                (item.href === "/admin/orders" && activePath === "/admin/tracking");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-emerald-100/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            {isExternalMarketplace ? (
              <a
                href={marketplaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" />
                Marketplace
              </a>
            ) : (
              <Link
                href={marketplaceUrl}
                prefetch
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" />
                Marketplace
              </Link>
            )}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/25 text-xs font-bold text-emerald-200">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-emerald-200/70">@{user.username}</p>
            </div>
          </div>
          <LogoutButton
            redirectTo="/admin/login"
            className="!w-full !justify-start !border-white/10 !bg-white/5 !text-emerald-100 hover:!bg-white/15"
          />
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileChrome
          navItems={navItems}
          activePath={activePath}
          roleLabel={roleLabel}
          userName={user.name}
          username={user.username}
          marketplaceUrl={marketplaceUrl}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-20 sm:px-6 lg:py-7 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
  );
}
