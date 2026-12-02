"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, History } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN } from "@/lib/format";

interface LogRow {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export default function AdminActivityLogsPage() {
  const [entityType, setEntityType] = useState("ALL");
  const [q, setQ] = useState("");
  const [logs, setLogs] = useState<LogRow[]>([]);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ entityType });
    if (q.trim()) qs.set("q", q.trim());
    const res = await fetch(`/api/admin/activity-logs?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setLogs(d.logs ?? []);
    }
  }, [entityType, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <AdminShell title="Employee Activity & Audit Logs" subtitle="Immutable log of staff and owner actions">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto">
          {["ALL", "PRODUCT", "INVENTORY_UNIT", "ORDER", "DELIVERY", "ENQUIRY", "EMPLOYEE", "ROLE", "SETTINGS", "AUTH"].map(
            (et) => (
              <button
                key={et}
                type="button"
                onClick={() => setEntityType(et)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold border ${
                  entityType === et
                    ? "bg-zinc-950 text-white border-zinc-950"
                    : "bg-white text-zinc-600 border-zinc-200"
                }`}
              >
                {et}
              </button>
            )
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search actor or action..."
            className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        {logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-400">
            <History className="mx-auto h-8 w-8 text-zinc-300 mb-2" />
            No activity logs recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-zinc-500 whitespace-nowrap">
                      {formatDateTimeIN(l.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-zinc-950">{l.actorName}</div>
                      <div className="text-[10px] text-zinc-400">{l.actorRole}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{l.entityType}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-emerald-700">{l.action}</td>
                    <td className="px-4 py-3 text-zinc-700">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
