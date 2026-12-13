import Link from "next/link";
import {
  ExternalLink,
  LayoutDashboard,
  MapPin,
  Package,
  PlusCircle,
  Smartphone,
  Store,
} from "lucide-react";
import type { CurrentUser } from "@/backend/lib/auth";
import { getMarketplaceUrl } from "@/backend/lib/portal-mode";
import { LogoutButton } from "../LogoutButton";

type ShopNavPath = "/shop" | "/shop/listings" | "/shop/listings/new" | "/shop/profile";

export function ShopShell({
  user,
  shopName,
  activePath,
  children,
}: {
  user: CurrentUser;
  shopName: string;
  activePath: ShopNavPath;
  children: React.ReactNode;
}) {
  const marketplaceUrl = getMarketplaceUrl();
  const isExternalMarketplace = /^https?:\/\//i.test(marketplaceUrl);
  const roleLabel = user.accountType === "OWNER" ? "Super Admin" : "Admin";

  const navItems: { href: ShopNavPath; label: string; icon: typeof LayoutDashboard }[] = [
    { href: "/shop", label: "Orders & OTP", icon: LayoutDashboard },
    { href: "/shop/listings", label: "Inventory", icon: Smartphone },
    { href: "/shop/listings/new", label: "Add Mobile", icon: PlusCircle },
    { href: "/shop/profile", label: "Shop Profile", icon: MapPin },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 pb-20 text-zinc-900 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <Link
              href="/shop"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900"
            >
              <Store className="h-5 w-5 text-emerald-600" />
              <span>
                TRAD<span className="text-[#0142FC]">e</span>{" "}
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  Company Shop
                </span>
              </span>
            </Link>
            <span className="hidden text-xs text-zinc-400 lg:inline">• {shopName}</span>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isExternalMarketplace ? (
              <a
                href={marketplaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 sm:inline-flex"
              >
                <Package className="h-3.5 w-3.5" />
                Marketplace
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <Link
                href={marketplaceUrl}
                className="hidden items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 sm:inline-flex"
              >
                <Package className="h-3.5 w-3.5" />
                Marketplace
              </Link>
            )}

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-zinc-900">{user.name}</p>
              <p className="text-[11px] text-zinc-500">{roleLabel}</p>
            </div>

            <LogoutButton portal="shop" redirectTo="/shop/login" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-zinc-200 bg-white/95 backdrop-blur md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium ${
                active ? "text-emerald-700" : "text-zinc-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
