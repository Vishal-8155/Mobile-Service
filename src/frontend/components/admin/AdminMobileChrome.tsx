"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  ShieldCheck,
  Smartphone,
  Truck,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "../LogoutButton";

export interface AdminNavItem {
  href: string;
  label: string;
  iconKey:
    | "overview"
    | "orders"
    | "users"
    | "listings"
    | "delivery"
    | "activity"
    | "reports"
    | "admins";
}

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

export function AdminMobileChrome({
  navItems,
  activePath,
  roleLabel,
  userName,
  username,
  marketplaceUrl = "/",
}: {
  navItems: AdminNavItem[];
  activePath: string;
  roleLabel: string;
  userName: string;
  username: string;
  marketplaceUrl?: string;
}) {
  const isExternalMarketplace = /^https?:\/\//i.test(marketplaceUrl);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (href: string) =>
    activePath === href || (href === "/admin/orders" && activePath === "/admin/tracking");

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link href="/admin" className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900">
            <span>
              TRAD<span className="text-[#0142FC]">e</span>
            </span>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              {roleLabel}
            </span>
          </Link>
        </div>

        <Link
          href="/admin/orders"
          aria-label="Orders"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
        >
          <Package className="h-4 w-4" />
        </Link>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col justify-between bg-[#0A2E23] p-4 text-white shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold tracking-tight">
                    TRAD<span className="text-emerald-400">e</span>
                  </span>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0A2E23]">
                    {roleLabel}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-100 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = ICONS[item.iconKey];
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-emerald-600 text-white"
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
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Marketplace
                  </a>
                ) : (
                  <Link
                    href={marketplaceUrl}
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Marketplace
                  </Link>
                )}
              </nav>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-3">
              <div className="text-xs">
                <p className="font-semibold text-white">{userName}</p>
                <p className="text-emerald-200/70">@{username}</p>
              </div>
              <LogoutButton
                redirectTo="/admin/login"
                className="!w-full !justify-center !border-white/15 !bg-white/10 !text-white hover:!bg-white/20"
              />
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-zinc-200 bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden"
      >
        <Link
          href="/admin"
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium ${
            isActive("/admin") ? "text-emerald-700" : "text-zinc-500"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          Overview
        </Link>
        <Link
          href="/admin/orders"
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium ${
            isActive("/admin/orders") ? "text-emerald-700" : "text-zinc-500"
          }`}
        >
          <Package className="h-4 w-4" />
          Orders
        </Link>
        <Link
          href="/admin/users"
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium ${
            isActive("/admin/users") ? "text-emerald-700" : "text-zinc-500"
          }`}
        >
          <Users className="h-4 w-4" />
          Users
        </Link>
        <Link
          href="/admin/listings/new"
          className="flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium text-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Create
        </Link>
      </nav>
    </>
  );
}
