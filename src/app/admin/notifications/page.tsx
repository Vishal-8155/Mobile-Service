"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN } from "@/lib/format";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/notifications", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setItems(d.notifications ?? []);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    load();
  };

  return (
    <AdminShell
      title="Notifications"
      subtitle="Orders, new customer leads, returns, and inventory alerts"
      actions={
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold"
        >
          <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
        </button>
      }
    >
      {items.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-zinc-300" />
          <p className="mt-3 text-sm text-zinc-500">All caught up! No notifications right now.</p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white overflow-hidden">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 ${
                n.isRead ? "bg-white" : "bg-emerald-50/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold">
                    {n.type}
                  </span>
                  <span className="text-sm font-bold text-zinc-950">{n.title}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-600">{n.message}</p>
                <div className="mt-1 text-[10px] text-zinc-400">{formatDateTimeIN(n.createdAt)}</div>
              </div>
              {n.link && (
                <Link
                  href={n.link}
                  className="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
                >
                  Open →
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
