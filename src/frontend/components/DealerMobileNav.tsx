"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Monitor, PlusCircle, ShoppingBag, User } from "lucide-react";

const TABS = [
  { href: "/", label: "Display", icon: Monitor, match: (p: string) => p === "/" || p.startsWith("/display") },
  { href: "/mobiles", label: "Buy", icon: ShoppingBag, match: (p: string) => p.startsWith("/mobiles") || p.startsWith("/product") },
  { href: "/sell", label: "Sell", icon: PlusCircle, match: (p: string) => p.startsWith("/sell") },
  { href: "/rewards", label: "Rewards", icon: Award, match: (p: string) => p.startsWith("/rewards") },
  { href: "/account", label: "Account", icon: User, match: (p: string) => p.startsWith("/account") || p.startsWith("/orders") },
] as const;

export function DealerMobileNav() {
  const pathname = usePathname() || "";

  return (
    <nav
      aria-label="Dealer Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-200 bg-white/95 px-1 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] backdrop-blur md:hidden"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] transition-colors ${
              active
                ? "bg-emerald-50 font-semibold text-[#0B3B2B]"
                : "font-medium text-zinc-500 hover:text-[#0B3B2B]"
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.75} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
