"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const qs = searchParams.toString();
  const currentUrl = qs ? `${pathname}?${qs}` : pathname;
  const [pendingFromUrl, setPendingFromUrl] = useState<string | null>(null);
  const [lastUrl, setLastUrl] = useState(currentUrl);

  // Clear loading state synchronously during render whenever the route changes
  if (lastUrl !== currentUrl) {
    setLastUrl(currentUrl);
    if (pendingFromUrl !== null) {
      setPendingFromUrl(null);
    }
  }

  // Safety timeout so aborted navigations never leave the bar stuck
  useEffect(() => {
    if (!pendingFromUrl) return;
    const t = setTimeout(() => setPendingFromUrl(null), 8000);
    return () => clearTimeout(t);
  }, [pendingFromUrl]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        anchor.target === "_blank" ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey
      ) {
        return;
      }
      const resolved = new URL(anchor.href, window.location.href);
      const targetUrl = `${resolved.pathname}${resolved.search}`;
      const nowUrl = `${window.location.pathname}${window.location.search}`;
      if (targetUrl !== nowUrl) {
        setPendingFromUrl(nowUrl);
      }
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  if (!pendingFromUrl || pendingFromUrl !== currentUrl) return null;

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-emerald-100">
        <div className="animate-route-bar h-full w-1/3 bg-emerald-600" />
      </div>
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 shadow-lg">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        Loading...
      </div>
    </>
  );
}
