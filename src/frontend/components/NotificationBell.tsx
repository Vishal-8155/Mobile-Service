"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Sparkles, X } from "lucide-react";
import { playNotificationChime } from "@/frontend/lib/sound";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function fetchNotifications() {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = await res.json();
        const list: NotificationItem[] = json.notifications || [];
        setItems(list);
        setUnread(json.unreadCount || 0);

        const newest = list[0];
        if (!initializedRef.current) {
          initializedRef.current = true;
          const stored =
            typeof window !== "undefined"
              ? sessionStorage.getItem("trade_last_notif_id")
              : null;
          lastSeenIdRef.current = stored || newest?.id || null;
          if (newest && !newest.isRead && stored && stored !== newest.id) {
            lastSeenIdRef.current = newest.id;
            sessionStorage.setItem("trade_last_notif_id", newest.id);
            setLiveToast(newest);
            playNotificationChime();
          } else if (newest?.id && !stored) {
            sessionStorage.setItem("trade_last_notif_id", newest.id);
          }
          return;
        }

        if (newest && newest.id !== lastSeenIdRef.current && !newest.isRead) {
          lastSeenIdRef.current = newest.id;
          if (typeof window !== "undefined") {
            sessionStorage.setItem("trade_last_notif_id", newest.id);
          }
          setLiveToast(newest);
          playNotificationChime();
        }
      } catch {
        // ignore transient polling failures
      }
    }

    fetchNotifications();
    const timer = setInterval(() => {
      if (
        typeof document === "undefined" ||
        document.hidden ||
        (typeof navigator !== "undefined" && !navigator.onLine)
      ) {
        return;
      }
      fetchNotifications();
    }, 20000);
    const onVisibilityChange = () => {
      if (!document.hidden && (typeof navigator === "undefined" || navigator.onLine)) {
        fetchNotifications();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onVisibilityChange);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!liveToast) return;
    const t = setTimeout(() => setLiveToast(null), 9000);
    return () => clearTimeout(t);
  }, [liveToast]);

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await fetch("/api/notifications", { method: "PATCH" }).catch(() => {});
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Notifications"
        className="relative rounded-xl border border-zinc-200 bg-white p-2 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white animate-pulse">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-zinc-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-zinc-100 pb-2">
            <span className="text-xs font-bold text-zinc-900">Notifications</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-zinc-400 hover:text-zinc-700"
            >
              Close
            </button>
          </div>
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-zinc-500">
              No notifications yet.
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {items.map((n) => (
                <Link
                  key={n.id}
                  href={n.link || "/account"}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 hover:bg-zinc-100"
                >
                  <p className="text-xs font-semibold text-zinc-900">{n.title}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-600">{n.message}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {liveToast &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="status"
            className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xl ring-1 ring-black/5 sm:bottom-6 sm:right-6"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-zinc-900">{liveToast.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-600">
                  {liveToast.message}
                </p>
                {liveToast.link && (
                  <Link
                    href={liveToast.link}
                    onClick={() => setLiveToast(null)}
                    className="mt-2 inline-block text-xs font-semibold text-emerald-700 underline"
                  >
                    View Order →
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
