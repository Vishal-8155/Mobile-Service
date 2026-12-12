"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface BannerSlide {
  id: string;
  src: string;
  alt: string;
  href: string;
  bgClass: string;
}

const BASE_SLIDES: BannerSlide[] = [
  {
    id: "rewards-tablet",
    src: "/images/banners/banner-rewards-tablet.png",
    alt: "100 Buy Mobiles — Receive a Business Tablet to Grow Your Mobile Shop",
    href: "/rewards",
    bgClass: "bg-gradient-to-r from-emerald-950 via-emerald-800 to-emerald-950",
  },
  {
    id: "membership-offer",
    src: "/images/banners/banner-membership.png",
    alt: "First 1 Month Free Membership — From 2nd Month ₹1,000 OFF (₹2,999 → ₹1,999)",
    href: "/account",
    bgClass: "bg-gradient-to-r from-blue-950 via-blue-800 to-blue-950",
  },
];

const MONTHLY_SALE_SLIDE: BannerSlide = {
  id: "monthly-sale",
  src: "/images/banners/banner-monthly-sale.png",
  alt: "Monthly Mega Sale (1st to 2nd Sunday) — 50% OFF Delivery (₹99) & Platform Fee (₹125)",
  href: "/mobiles",
  bgClass: "bg-gradient-to-r from-orange-700 via-orange-600 to-orange-700",
};

export function HeaderPromoSlider({
  monthlyOfferActive = false,
}: {
  monthlyOfferActive?: boolean;
}) {
  const slides = monthlyOfferActive
    ? [...BASE_SLIDES, MONTHLY_SALE_SLIDE]
    : BASE_SLIDES;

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
    }, 10000);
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
      <div className="relative min-h-0 w-full overflow-hidden bg-zinc-950">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide) => (
            <Link
              key={slide.id}
              href={slide.href}
              tabIndex={collapsed ? -1 : undefined}
              className={`relative flex w-full shrink-0 items-center justify-center overflow-hidden py-1 ${slide.bgClass}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.src}
                alt={slide.alt}
                className="mx-auto h-auto max-h-24 w-auto max-w-full object-contain sm:max-h-28 md:max-h-32 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
              />
            </Link>
          ))}
        </div>

        {/* Compact dot indicators */}
        <div
          className={`absolute bottom-1.5 right-3 flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-0.5 backdrop-blur-sm ${
            collapsed ? "pointer-events-none" : "pointer-events-auto"
          }`}
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              tabIndex={collapsed ? -1 : undefined}
              aria-label={`Show banner ${idx + 1}: ${slide.alt}`}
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
