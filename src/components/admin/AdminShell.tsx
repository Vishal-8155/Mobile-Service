"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Smartphone,
  Boxes,
  ShoppingCart,
  Users,
  MessageSquareMore,
  UserCog,
  Shield,
  Truck,
  Star,
  Tag,
  BarChart3,
  FileSpreadsheet,
  Bell,
  Settings,
  History,
  Menu,
  X,
  LogOut,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
} from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";
import { PERMISSIONS, PermissionKey } from "@/lib/permissions";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionKey;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, permission: PERMISSIONS.VIEW_DASHBOARD },
  { label: "Products", href: "/admin/products", icon: Smartphone, permission: PERMISSIONS.MANAGE_PRODUCTS },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes, permission: PERMISSIONS.MANAGE_INVENTORY },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart, permission: PERMISSIONS.VIEW_ORDERS },
  { label: "Deliveries", href: "/admin/deliveries", icon: Truck, permission: PERMISSIONS.MANAGE_DELIVERIES },
  { label: "Enquiries (CRM)", href: "/admin/enquiries", icon: MessageSquareMore, permission: PERMISSIONS.MANAGE_ENQUIRIES },
  { label: "Customers", href: "/admin/customers", icon: Users, permission: PERMISSIONS.MANAGE_CUSTOMERS },
  { label: "Reviews", href: "/admin/reviews", icon: Star, permission: PERMISSIONS.MANAGE_REVIEWS },
  { label: "Coupons", href: "/admin/coupons", icon: Tag, permission: PERMISSIONS.MANAGE_COUPONS },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, permission: PERMISSIONS.VIEW_ANALYTICS },
  { label: "Reports", href: "/admin/reports", icon: FileSpreadsheet, permission: PERMISSIONS.VIEW_ANALYTICS },
  { label: "Employees", href: "/admin/employees", icon: UserCog, permission: PERMISSIONS.MANAGE_EMPLOYEES },
  { label: "Roles & Access", href: "/admin/roles", icon: Shield, permission: PERMISSIONS.MANAGE_ROLES },
  { label: "Activity Logs", href: "/admin/activity-logs", icon: History, permission: PERMISSIONS.VIEW_ACTIVITY_LOGS },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Settings", href: "/admin/settings", icon: Settings, permission: PERMISSIONS.MANAGE_SETTINGS },
];

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoaded, refreshAuth } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastNotifFetchRef = React.useRef<number>(0);

  useEffect(() => {
    if (authLoaded) {
      if (!user || (user.accountType !== "OWNER" && user.accountType !== "EMPLOYEE")) {
        router.push(`/admin/login?redirect=${encodeURIComponent(pathname)}`);
      }
    }
  }, [authLoaded, user, pathname, router]);

  useEffect(() => {
    if (!user || (user.accountType !== "OWNER" && user.accountType !== "EMPLOYEE")) {
      return;
    }
    const now = Date.now();
    if (
      lastNotifFetchRef.current > 0 &&
      pathname !== "/admin/notifications" &&
      now - lastNotifFetchRef.current < 60_000
    ) {
      return;
    }
    lastNotifFetchRef.current = now;
    fetch("/api/admin/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.unreadCount !== undefined) setUnreadCount(d.unreadCount);
      })
      .catch(() => {});
  }, [user, pathname]);

  const canAccess = (perm?: PermissionKey) => {
    if (!user) return false;
    if (user.accountType === "OWNER") return true;
    if (!perm) return true;
    return user.permissions?.includes(perm) ?? false;
  };

  const visibleNav = NAV_ITEMS.filter((item) => canAccess(item.permission));

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshAuth();
    router.push("/admin/login");
  };

  if (!authLoaded || !user || (user.accountType !== "OWNER" && user.accountType !== "EMPLOYEE")) {
    return (
      <div className="min-h-screen flex bg-[#F8FAFC] animate-pulse">
        <div className="hidden lg:block w-60 border-r border-zinc-200 bg-white p-4 space-y-3">
          <div className="h-9 rounded-lg bg-zinc-200" />
          <div className="pt-4 space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-8 rounded-xl bg-zinc-100" />
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col">
          <div className="h-16 border-b border-zinc-200 bg-white px-6 flex items-center justify-between">
            <div className="h-6 w-40 rounded bg-zinc-200" />
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
              <span>Loading workspace...</span>
            </div>
          </div>
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white" />
              ))}
            </div>
            <div className="h-64 rounded-2xl border border-zinc-200 bg-white" />
          </div>
        </div>
      </div>
    );
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-zinc-200">
      <div className="flex h-16 items-center justify-between px-4 border-b border-zinc-200">
        {!collapsed && (
          <Link href="/admin" className="flex items-center gap-2.5">
            <img
              src="/brand/trade-logo.jpg"
              alt="TRADe"
              className="h-6 w-auto object-contain mix-blend-multiply"
            />
            <div className="leading-none">
              <div className="text-xs font-extrabold text-zinc-950">Admin</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                {user.accountType === "OWNER" ? "Owner Access" : user.roleDisplayName || "Staff"}
              </div>
            </div>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {visibleNav.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {!collapsed && item.href === "/admin/notifications" && unreadCount > 0 && (
                <span className="ml-auto rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 p-3 space-y-2">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {!collapsed && <span>View Customer Store</span>}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-zinc-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-zinc-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-3 z-20 rounded-lg p-1.5 text-zinc-500"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 -ml-1 text-zinc-600 hover:bg-zinc-100 shrink-0"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-zinc-950 truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-zinc-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {actions}
            <Link
              href="/admin/notifications"
              className="relative rounded-xl border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs">
              <div className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-bold text-zinc-900">{user.name}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
