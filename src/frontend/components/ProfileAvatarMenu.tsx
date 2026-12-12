"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Award,
  LogOut,
  Monitor,
  PlusCircle,
  Shield,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";

function getInitials(name: string, shopName: string): string {
  const src = (name || shopName || "TR").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function ProfileAvatarMenu({
  name,
  shopName,
  username,
  isAdmin,
  showNavLinks = true,
  redirectTo = "/login",
}: {
  name: string;
  shopName: string;
  username: string;
  isAdmin: boolean;
  showNavLinks?: boolean;
  redirectTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isOnProfilePage =
    pathname === "/account" || Boolean(pathname?.startsWith("/account/"));
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      const portal = redirectTo.startsWith("/admin")
        ? "admin"
        : redirectTo.startsWith("/delivery")
          ? "delivery"
          : "user";
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portal }),
      });
      router.push(redirectTo);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const initials = getInitials(name, shopName);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open profile menu"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-600 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
      >
        {initials}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl">
          <div className="border-b border-zinc-100 px-3 py-2.5">
            <p className="truncate text-xs font-bold text-zinc-900">{shopName}</p>
            <p className="truncate text-[11px] text-zinc-500">
              {name} • @{username}
            </p>
          </div>

          {!isOnProfilePage && (
            <div className="pt-1.5">
              <Link
                href="/account"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                <User className="h-3.5 w-3.5 text-zinc-500" />
                Profile
              </Link>
            </div>
          )}

          {showNavLinks && (
            <div className="space-y-0.5 border-b border-zinc-100 py-1.5 md:hidden">
              <Link
                href="/mobiles"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-zinc-500" />
                Buy Mobiles
              </Link>
              <Link
                href="/sell"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                <PlusCircle className="h-3.5 w-3.5 text-zinc-500" />
                Sell Phone
              </Link>
              <Link
                href="/rewards"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                <Award className="h-3.5 w-3.5 text-amber-500" />
                Rewards
              </Link>
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                <Monitor className="h-3.5 w-3.5 text-zinc-500" />
                Customer View
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Admin Panel
                </Link>
              )}
            </div>
          )}

          <div className="space-y-0.5 pt-1.5">
            <Link
              href="/mobiles"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Store className="h-3.5 w-3.5 text-zinc-500" />
              Marketplace
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
