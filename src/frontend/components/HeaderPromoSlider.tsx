"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarClock, Sparkles, Tablet } from "lucide-react";

interface BannerSlide {
  id: string;
  href: string;
  ariaLabel: string;
  bgClass: string;
  renderContent: () => React.ReactNode;
}

const BASE_SLIDES: BannerSlide[] = [
  {
    id: "rewards-tablet",
    href: "/rewards",
    ariaLabel: "100 Buy Mobiles — Get a Business Tablet to Grow Your Mobile Shop",
    bgClass: "bg-gradient-to-r from-[#06231a] via-[#0b4632] to-[#06231a]",
    renderContent: () => (
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/20 text-amber-300 sm:h-11 sm:w-11">
            <Tablet className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold tracking-wide text-white sm:text-sm md:text-base">
              100 BUY MOBILES →{" "}
              <span className="text-amber-300">GET A BUSINESS TABLET</span>
            </p>
            <p className="truncate text-[10px] text-emerald-100/90 sm:text-xs">
              Business &amp; Marketing Support Tool to Grow Your Mobile Shop
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200 sm:inline-flex">
          Track Progress
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    ),
  },
  {
    id: "membership-offer",
    href: "/account",
    ariaLabel:
      "First 1 Month Free Membership for New Shop Owners — From 2nd Month ₹1,999 (₹1,000 OFF from ₹2,999)",
    bgClass: "bg-gradient-to-r from-[#081b4b] via-[#0142FC] to-[#081b4b]",
    renderContent: () => (
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-amber-300 sm:h-11 sm:w-11">
            <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold tracking-wide text-white sm:text-sm md:text-base">
              NEW SHOP OWNERS:{" "}
              <span className="text-amber-300">1ST MONTH FREE MEMBERSHIP</span>
            </p>
            <p className="truncate text-[10px] text-blue-100 sm:text-xs">
              From 2nd Month:{" "}
              <span className="line-through opacity-75">₹2,999</span>{" "}
              <strong className="text-white">₹1,999/mo</strong> (₹1,000 OFF)
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0142FC] shadow-xs sm:inline-flex">
          ₹1,000 OFF Plan
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    ),
  },
];

function getMonthlySaleSlide(monthlyOfferActive: boolean): BannerSlide {
  return {
    id: "monthly-sale",
    href: "/mobiles",
    ariaLabel: monthlyOfferActive
      ? "2nd Sunday Only 1-Day Offer — 50% OFF Delivery (₹99) & Platform Fee (₹125) — Live Today"
      : "Monthly 2nd Sunday 1-Day Offer — 50% OFF Delivery (₹99) & Platform Fee (₹125)",
    bgClass: "bg-gradient-to-r from-orange-700 via-rose-600 to-orange-700",
    renderContent: () => (
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200/40 bg-white/15 text-amber-200 sm:h-11 sm:w-11">
            <CalendarClock className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold tracking-wide text-white sm:text-sm md:text-base">
              MONTHLY MEGA SALE • 50% OFF DELIVERY &amp; PLATFORM FEES
            </p>
            <p className="truncate text-[10px] text-orange-50 sm:text-xs">
              Delivery ₹99 • Platform Fee ₹125 •{" "}
              {monthlyOfferActive
                ? "Valid Today Only (2nd Sunday)"
                : "Every Month 2nd Sunday (1-Day Offer)"}
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1 text-xs font-extrabold text-orange-700 shadow-xs sm:inline-flex">
          {monthlyOfferActive
            ? "2ND SUNDAY • LIVE TODAY"
            : "EVERY 2ND SUNDAY • 1-DAY OFFER"}
        </span>
      </div>
    ),
  };
}

export function HeaderPromoSlider({
  monthlyOfferActive = false,
}: {
  monthlyOfferActive?: boolean;
}) {
  const slides = [...BASE_SLIDES, getMonthlySaleSlide(monthlyOfferActive)];

  const [activeIndex, setActiveIndex] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const safeIndex = activeIndex % slides.length;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setCollapsed((prev) => {
        if (!prev && y > 24) return true;
        if (prev && y < 8) return false;
        return prev;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (collapsed) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [slides.length, collapsed]);

  return (
    <div
      data-testid="promo-banner-slider"
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
        collapsed
          ? "pointer-events-none grid-rows-[0fr] opacity-0"
          : "grid-rows-[1fr] border-b border-zinc-200 opacity-100"
      }`}
      role="region"
      aria-label="Promotional Offers"
      aria-hidden={collapsed}
    >
      <div className="relative min-h-0 w-full overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide) => (
            <Link
              key={slide.id}
              href={slide.href}
              tabIndex={collapsed ? -1 : undefined}
              aria-label={slide.ariaLabel}
              className={`relative flex w-full shrink-0 items-center ${slide.bgClass}`}
            >
              {slide.renderContent()}
            </Link>
          ))}
        </div>

        {/* Compact dot indicators */}
        <div
          className={`absolute bottom-1 right-3 flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-0.5 backdrop-blur-sm ${
            collapsed ? "pointer-events-none" : "pointer-events-auto"
          }`}
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              tabIndex={collapsed ? -1 : undefined}
              aria-label={`Show banner ${idx + 1}: ${slide.ariaLabel}`}
              onClick={() => setActiveIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIndex
                  ? "w-4 bg-white"
                  : "w-1.5 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
