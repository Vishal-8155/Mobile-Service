"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  ShieldCheck,
  Package,
  PhoneCall,
  Loader2,
} from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatINR } from "@/lib/format";
import { notifyNavigationStart } from "./NavigationLoader";

interface SuggestionItem {
  id: string;
  slug: string;
  title: string;
  sellingPrice: number;
  promoPrice: number | null;
  storage: string;
  conditionGrade: string;
  brand: { name: string };
  images: Array<{ url: string }>;
}

interface NavbarProps {
  businessName?: string;
  announcementText?: string;
  announcementActive?: boolean;
}

export function Navbar({
  businessName = "TRADe",
  announcementText = "Free Express Insured Delivery across India on orders above ₹10,000 • 40-Point QC Tested",
  announcementActive = true,
}: NavbarProps) {
  const router = useRouter();
  const { user, cartSummary, wishlistIds } = useStore();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    const timer = setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await fetch(
          `/api/products?mode=suggest&q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions ?? []);
        }
      } catch {
        // ignore
      } finally {
        setSuggestLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggest(false);
    const trimmed = query.trim();
    notifyNavigationStart();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/mobiles");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md">
      {announcementActive && announcementText && (
        <div className="bg-zinc-950 text-zinc-100 text-xs py-2 px-4 text-center font-medium tracking-wide">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>{announcementText}</span>
          </span>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
          {/* Brand + Mobile Menu Button */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden rounded-lg p-2 -ml-1 text-zinc-700 hover:bg-zinc-100 shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
              <img
                src="/brand/trade-logo.jpg"
                alt={businessName}
                className="h-7 sm:h-8 w-auto object-contain mix-blend-multiply"
              />
              <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-widest text-blue-700">
                Certified Phones
              </span>
            </Link>
          </div>

          {/* Search Bar (Desktop) */}
          <div ref={searchRef} className="relative hidden md:block flex-1 max-w-xl">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSuggest(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 2) {
                    setSuggestions([]);
                    setSuggestLoading(false);
                  }
                  setShowSuggest(true);
                }}
                placeholder="Search iPhone 15 Pro, Galaxy S24, OnePlus 12, 256GB..."
                aria-label="Search refurbished smartphones"
                className="w-full rounded-full border border-zinc-200 bg-zinc-50 pl-10 pr-4 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none transition-colors"
              />
            </form>

            {showSuggest && (suggestLoading || suggestions.length > 0) && (
              <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-zinc-200 bg-white shadow-xl overflow-hidden z-50">
                <div className="flex items-center justify-between px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-zinc-100">
                  <span>Matching Devices</span>
                  {suggestLoading && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  )}
                </div>
                {suggestLoading && suggestions.length === 0 ? (
                  <div className="px-4 py-4 flex items-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                    <span>Searching verified devices...</span>
                  </div>
                ) : (
                  <>
                <ul className="divide-y divide-zinc-100">
                  {suggestions.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/product/${s.slug}`}
                        onClick={() => setShowSuggest(false)}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50 transition-colors"
                      >
                        <img
                          src={s.images[0]?.url || "/samples/iphone-15-pro.svg"}
                          alt={s.title}
                          className="h-10 w-10 rounded-lg object-cover bg-zinc-100 border border-zinc-100"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 truncate">
                            {s.title}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {s.brand.name} • {s.storage} • {s.conditionGrade}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-zinc-950 tabular-nums">
                          {formatINR(s.promoPrice ?? s.sellingPrice)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/search?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setShowSuggest(false)}
                  className="block bg-zinc-50 px-4 py-2.5 text-center text-xs font-semibold text-emerald-700 hover:bg-zinc-100 border-t border-zinc-100"
                >
                  View all results for &ldquo;{query.trim()}&rdquo; →
                </Link>
                </>
                )}
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <Link
              href="/track-order"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
            >
              <Package className="h-4 w-4" />
              <span>Track Order</span>
            </Link>
            <Link
              href="/contact"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
            >
              <PhoneCall className="h-4 w-4" />
              <span>Help</span>
            </Link>

            <Link
              href="/account/wishlist"
              className="relative rounded-full p-2 sm:p-2.5 text-zinc-700 hover:bg-zinc-100 transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="h-5 w-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute right-0.5 top-0.5 sm:right-1 sm:top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className="relative rounded-full p-2 sm:p-2.5 text-zinc-700 hover:bg-zinc-100 transition-colors"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartSummary.itemCount > 0 && (
                <span className="absolute right-0.5 top-0.5 sm:right-1 sm:top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[10px] font-bold text-white">
                  {cartSummary.itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                href={
                  user.accountType === "OWNER" || user.accountType === "EMPLOYEE"
                    ? "/admin"
                    : "/account"
                }
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors"
              >
                <User className="h-4 w-4 text-emerald-700" />
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {user.name.split(" ")[0]}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Sub-nav quick links */}
        <nav
          aria-label="Main categories"
          className="hidden lg:flex items-center gap-4 xl:gap-6 overflow-x-auto py-2.5 text-xs font-medium text-zinc-600 border-t border-zinc-100"
        >
          <Link href="/mobiles" className="text-zinc-950 font-semibold hover:text-emerald-700 whitespace-nowrap shrink-0">
            All Smartphones
          </Link>
          <Link href="/brand/apple" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Apple iPhones</Link>
          <Link href="/brand/samsung" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Samsung Galaxy</Link>
          <Link href="/brand/oneplus" className="hover:text-zinc-950 whitespace-nowrap shrink-0">OnePlus</Link>
          <Link href="/brand/google-pixel" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Google Pixel</Link>
          <Link href="/mobiles?maxPrice=15000" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Under ₹15,000</Link>
          <Link href="/mobiles?maxPrice=20000" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Under ₹20,000</Link>
          <Link href="/mobiles?condition=Like+New" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Like-New Flagships</Link>
          <Link href="/about" className="ml-auto hover:text-zinc-950 whitespace-nowrap shrink-0">40-Point QC Process</Link>
          <Link href="/warranty-policy" className="hover:text-zinc-950 whitespace-nowrap shrink-0">Warranty</Link>
        </nav>

        {/* Mobile Search Bar */}
        <div className="pb-3 md:hidden relative">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={query}
              onFocus={() => setShowSuggest(true)}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                if (val.trim().length < 2) {
                  setSuggestions([]);
                  setSuggestLoading(false);
                }
                setShowSuggest(true);
              }}
              placeholder="Search iPhone, Samsung, OnePlus..."
              aria-label="Search smartphones"
              className="w-full rounded-full border border-zinc-200 bg-zinc-50 pl-10 pr-4 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </form>

          {showSuggest && (suggestLoading || suggestions.length > 0) && (
            <div className="mt-2 rounded-2xl border border-zinc-200 bg-white shadow-xl overflow-hidden z-50">
              {suggestLoading && suggestions.length === 0 ? (
                <div className="px-4 py-3 flex items-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>Searching verified devices...</span>
                </div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {suggestions.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/product/${s.slug}`}
                        onClick={() => setShowSuggest(false)}
                        className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-zinc-50"
                      >
                        <img
                          src={s.images[0]?.url || "/samples/iphone-15-pro.svg"}
                          alt={s.title}
                          className="h-9 w-9 rounded-lg object-cover bg-zinc-100 border border-zinc-100 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 truncate">
                            {s.title}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {s.brand.name} • {s.storage}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-zinc-950 tabular-nums shrink-0">
                          {formatINR(s.promoPrice ?? s.sellingPrice)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-1.5 text-sm">
          <Link href="/mobiles" onClick={() => setMobileOpen(false)} className="block py-2 font-semibold text-zinc-950">
            All Smartphones
          </Link>
          <Link href="/brand/apple" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Apple iPhones
          </Link>
          <Link href="/brand/samsung" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Samsung Galaxy
          </Link>
          <Link href="/brand/oneplus" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            OnePlus
          </Link>
          <Link href="/brand/google-pixel" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Google Pixel
          </Link>
          <Link href="/mobiles?maxPrice=15000" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Phones Under ₹15,000
          </Link>
          <Link href="/mobiles?maxPrice=20000" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Phones Under ₹20,000
          </Link>
          <Link href="/track-order" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Track Order
          </Link>
          <Link href="/contact" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Contact &amp; Enquiry
          </Link>
          <Link href="/about" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Quality Inspection
          </Link>
          <Link href="/warranty-policy" onClick={() => setMobileOpen(false)} className="block py-2 text-zinc-700">
            Warranty Policy
          </Link>
        </div>
      )}
    </header>
  );
}
