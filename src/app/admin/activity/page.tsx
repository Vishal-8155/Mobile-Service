import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Activity, Search } from "lucide-react";
import { prisma } from "@/backend/lib/prisma";
import { requireAdminPage } from "@/backend/lib/auth";
import { formatIST } from "@/backend/lib/time";
import { AdminShell } from "@/frontend/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Recent Admin Activity",
};

type ActivityRow = {
  id: string;
  source: "AUDIT" | "ORDER";
  action: string;
  actorName: string;
  actorRole: string;
  targetLabel: string;
  targetHref?: string;
  detail: string;
  ipAddress?: string | null;
  createdAt: Date;
};

function resolveAuditHref(targetType: string, targetId: string): string | undefined {
  if (targetType === "Order") return `/admin/orders/${targetId}`;
  if (targetType === "User") return `/admin/users/${targetId}`;
  if (targetType === "Product") return `/admin/listings/${targetId}/edit`;
  return undefined;
}

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; type?: string }>;
}) {
  const admin = await requireAdminPage();
  const sp = (await searchParams) || {};
  const q = sp.q?.trim() || "";
  const filterType: "all" | "audit" | "orders" =
    sp.type === "audit" || sp.type === "orders" ? sp.type : "all";

  const [auditLogs, orderEvents] = await Promise.all([
    filterType === "orders"
      ? Promise.resolve([])
      : prisma.adminAuditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
    filterType === "audit"
      ? Promise.resolve([])
      : prisma.orderEvent.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
          include: {
            order: {
              select: { id: true, orderNumber: true, productTitle: true },
            },
          },
        }),
  ]);

  const combined: ActivityRow[] = [
    ...auditLogs.map((log) => ({
      id: `audit-${log.id}`,
      source: "AUDIT" as const,
      action: log.action.replace(/_/g, " "),
      actorName: log.actorName,
      actorRole: log.actorRole,
      targetLabel: `${log.targetType} #${log.targetId.slice(-6)}`,
      targetHref: resolveAuditHref(log.targetType, log.targetId),
      detail: log.reason || `${log.action.replace(/_/g, " ")} on ${log.targetType}`,
      ipAddress: log.ipAddress,
      createdAt: log.createdAt,
    })),
    ...orderEvents.map((ev) => ({
      id: `event-${ev.id}`,
      source: "ORDER" as const,
      action: ev.type.replace(/_/g, " "),
      actorName: ev.actorName || "System",
      actorRole: "ORDER",
      targetLabel: `${ev.order.orderNumber} (${ev.order.productTitle})`,
      targetHref: `/admin/orders/${ev.order.id}`,
      detail: ev.message,
      ipAddress: null,
      createdAt: ev.createdAt,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const ql = q.toLowerCase();
  const visible = ql
    ? combined.filter(
        (row) =>
          row.action.toLowerCase().includes(ql) ||
          row.actorName.toLowerCase().includes(ql) ||
          row.targetLabel.toLowerCase().includes(ql) ||
          row.detail.toLowerCase().includes(ql)
      )
    : combined;

  const tabs: Array<{ key: "all" | "audit" | "orders"; label: string }> = [
    { key: "all", label: "All Activity" },
    { key: "audit", label: "Admin Audit Logs" },
    { key: "orders", label: "Order Events" },
  ];

  return (
    <AdminShell user={admin} activePath="/admin/activity">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Overview
            </Link>
            <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold text-zinc-900">
              <Activity className="h-6 w-6 text-emerald-700" />
              Recent Admin Activity
            </h1>
            <p className="text-xs text-zinc-500">
              Full chronological log of admin actions, rider resets, issue resolutions, and order timeline events.
            </p>
          </div>

          <form
            method="GET"
            action="/admin/activity"
            className="flex w-full items-center gap-2 sm:w-auto"
          >
            {filterType !== "all" && (
              <input type="hidden" name="type" value={filterType} />
            )}
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search actor, action, order..."
                className="input !pl-8"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Search
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const params = new URLSearchParams();
            if (tab.key !== "all") params.set("type", tab.key);
            if (q) params.set("q", q);
            const href = params.toString()
              ? `/admin/activity?${params.toString()}`
              : "/admin/activity";
            const active = filterType === tab.key;
            return (
              <Link
                key={tab.key}
                href={href}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
          <span className="ml-auto text-xs text-zinc-500">
            Showing {visible.length} entries
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          {visible.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No activity entries match your search or filter.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {visible.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 text-xs hover:bg-zinc-50/70"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          row.source === "AUDIT"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-sky-200 bg-sky-50 text-sky-800"
                        }`}
                      >
                        {row.source === "AUDIT" && (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        {row.action}
                      </span>
                      <span className="font-semibold text-zinc-900">
                        {row.actorName}
                      </span>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                        {row.actorRole}
                      </span>
                      {row.targetHref ? (
                        <Link
                          href={row.targetHref}
                          className="font-mono text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          {row.targetLabel}
                        </Link>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-500">
                          {row.targetLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-700">{row.detail}</p>
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-zinc-400">
                    <p>{formatIST(row.createdAt)} IST</p>
                    {row.ipAddress && (
                      <p className="font-mono text-[10px] text-zinc-400">
                        IP {row.ipAddress}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
