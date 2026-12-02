"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export function notifyNavigationStart() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("trade:nav-start"));
  }
}

function NavigationLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [active, setActive] = useState(false);
  const [showPill, setShowPill] = useState(false);

  const pillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (pillTimerRef.current) {
      clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishNavigation = useCallback(() => {
    clearTimers();
    setActive(false);
    setShowPill(false);
  }, [clearTimers]);

  const startNavigation = useCallback(() => {
    clearTimers();
    setActive(true);
    setShowPill(false);

    pillTimerRef.current = setTimeout(() => {
      setShowPill(true);
    }, 220);

    safetyTimerRef.current = setTimeout(() => {
      finishNavigation();
    }, 10000);
  }, [clearTimers, finishNavigation]);

  useEffect(() => {
    const t = setTimeout(() => {
      finishNavigation();
    }, 0);
    return () => clearTimeout(t);
  }, [routeKey, finishNavigation]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }

      if (
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:")
      ) {
        return;
      }

      try {
        const destUrl = new URL(anchor.href, window.location.href);
        if (destUrl.origin !== window.location.origin) return;

        const current = `${window.location.pathname}${window.location.search}`;
        const next = `${destUrl.pathname}${destUrl.search}`;
        if (current === next) return;

        startNavigation();
      } catch {
        // ignore invalid URLs
      }
    };

    const handleCustomNav = () => {
      startNavigation();
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("trade:nav-start", handleCustomNav);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("trade:nav-start", handleCustomNav);
      clearTimers();
    };
  }, [startNavigation, clearTimers]);

  if (!active) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[100] h-0.5 bg-emerald-100 overflow-hidden pointer-events-none"
      >
        <div className="h-full w-1/3 rounded-full bg-emerald-600 animate-route-bar" />
      </div>

      {showPill && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[100] pointer-events-none flex items-center gap-2 rounded-full bg-zinc-950/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-zinc-800 backdrop-blur-xs"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
          <span>Loading...</span>
        </div>
      )}
    </>
  );
}

export function NavigationLoader() {
  return (
    <Suspense fallback={null}>
      <NavigationLoaderInner />
    </Suspense>
  );
}
