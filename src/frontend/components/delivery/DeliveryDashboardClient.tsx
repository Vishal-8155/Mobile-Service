"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Headphones,
  History,
  KeyRound,
  LayoutGrid,
  Lock,
  MapPin,
  Package,
  Phone,
  Truck,
  User,
} from "lucide-react";
import { DeliveryAcceptSheet } from "@/frontend/components/delivery/DeliveryAcceptSheet";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

export interface DeliveryCardOrder {
  id: string;
  orderNumber: string;
  productTitle: string;
  ram: string;
  storage: string;
  status: string;
  returnStatus?: string;
  statusLabel: string;
  statusBadgeClass: string;
  pickupDone: boolean;
  codAmountFormatted: string;
  assignedDateFormatted: string;
  openIssueCount?: number;
  sellerShop: string;
  sellerName: string;
  sellerAddress: string | null;
  sellerPhone: string | null;
  sellerMapUrl: string | null;
  buyerShop: string;
  buyerName: string;
  buyerAddress: string | null;
  buyerPhone: string | null;
  buyerMapUrl: string | null;
}

export function DeliveryDashboardClient({
  partnerName,
  initialIsOnline = true,
  orders,
}: {
  partnerName: string;
  initialIsOnline?: boolean;
  orders: DeliveryCardOrder[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"ASSIGNED" | "IN_PROGRESS" | "RETURNS" | "DELIVERED">(
    "ASSIGNED"
  );
  const [showSupport, setShowSupport] = useState(false);
  const [isOnline, setIsOnline] = useState(initialIsOnline);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }
    navigator.serviceWorker
      .getRegistration("/sw.js")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        setPushSupported(true);
        if (sub) setPushSubscribed(true);
      })
      .catch(() => {});
  }, []);

  async function handleTogglePush() {
    if (!pushSupported || pushBusy) return;
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
        setPushSubscribed(false);
        return;
      }

      const keyRes = await fetch("/api/push/vapid-public-key");
      const keyJson = (await keyRes.json()) as {
        enabled?: boolean;
        publicKey?: string | null;
      };
      if (!keyJson.enabled || !keyJson.publicKey) {
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        }),
      });
      if (saveRes.ok) {
        setPushSubscribed(true);
      }
    } catch {
      // Ignore browser push rejection or unsupported environment
    } finally {
      setPushBusy(false);
    }
  }

  async function handleToggleOnline() {
    if (togglingStatus) return;
    const next = !isOnline;
    setIsOnline(next);
    setTogglingStatus(true);
    try {
      const res = await fetch("/api/delivery/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isOnline: next }),
      });
      if (!res.ok) {
        setIsOnline(!next);
        return;
      }
      router.refresh();
    } catch {
      setIsOnline(!next);
    } finally {
      setTogglingStatus(false);
    }
  }

  const assignedList = orders.filter(
    (o) =>
      o.status === "PICKUP_ASSIGNED" ||
      o.status === "PICKUP_VERIFICATION_PENDING"
  );
  const inProgressList = orders.filter(
    (o) => o.status === "COLLECTED" || o.status === "HANDOVER_PENDING"
  );
  const returnsList = orders.filter(
    (o) => o.returnStatus === "PICKUP_ASSIGNED" || o.returnStatus === "PICKED_UP"
  );
  const completedCount = orders.filter((o) => o.status === "COMPLETED").length;
  const failedCount = orders.filter((o) => o.status === "FAILED").length;
  const deliveredList = orders.filter(
    (o) =>
      (o.status === "COMPLETED" ||
        o.status === "FAILED" ||
        o.status === "CANCELLED") &&
      o.returnStatus !== "PICKUP_ASSIGNED" &&
      o.returnStatus !== "PICKED_UP"
  );

  const activeItems =
    tab === "ASSIGNED"
      ? assignedList
      : tab === "IN_PROGRESS"
        ? inProgressList
        : tab === "RETURNS"
          ? returnsList
          : deliveredList;

  const firstOtpOrder = assignedList[0] ?? inProgressList[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Rider Hero Card (Light Mode, Gintaa/Rapido inspired) */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-emerald-50">
            Welcome back, {partnerName}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {pushSupported && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleTogglePush}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-black/20 px-3 py-2 text-xs font-semibold text-white transition hover:bg-black/30 disabled:opacity-60"
              >
                {pushSubscribed ? (
                  <>
                    <Bell className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Alerts On</span>
                  </>
                ) : (
                  <>
                    <BellOff className="h-3.5 w-3.5 text-amber-200" />
                    <span>Enable Alerts</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
            role="switch"
            aria-checked={isOnline}
            aria-label="Toggle Online Status"
            disabled={togglingStatus}
            onClick={handleToggleOnline}
            className={`inline-flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
              isOnline ? "bg-black/25 hover:bg-black/35" : "bg-zinc-900/70 hover:bg-zinc-900/85"
            } disabled:opacity-60`}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isOnline ? "animate-pulse bg-emerald-300" : "bg-zinc-400"
                }`}
              />
              <span>Status: {isOnline ? "ONLINE" : "OFFLINE"}</span>
            </span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                isOnline ? "bg-emerald-400" : "bg-zinc-600"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  isOnline ? "translate-x-4" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 sm:grid-cols-5">
          <div>
            <p className="text-[11px] text-emerald-100">Assigned Orders</p>
            <p className="tabular-nums text-2xl font-bold">{orders.length}</p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-100">Pending Pickups</p>
            <p className="tabular-nums text-2xl font-bold">
              {assignedList.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-100">In Transit</p>
            <p className="tabular-nums text-2xl font-bold">
              {inProgressList.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-100">Completed</p>
            <p className="tabular-nums text-2xl font-bold">
              {completedCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-100">Failed</p>
            <p className="tabular-nums text-2xl font-bold text-rose-200">
              {failedCount}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => setTab("ASSIGNED")}
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
        >
          <LayoutGrid className="h-4 w-4 text-sky-600" />
          <p className="text-xs font-bold text-zinc-900">My Deliveries</p>
          <p className="text-[11px] text-zinc-500">Assigned &amp; pending</p>
        </button>

        <Link
          href={firstOtpOrder ? `/delivery/orders/${firstOtpOrder.id}` : "#"}
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
        >
          <KeyRound className="h-4 w-4 text-amber-600" />
          <p className="text-xs font-bold text-zinc-900">OTP Verification</p>
          <p className="text-[11px] text-zinc-500">
            {firstOtpOrder ? "Verify active order" : "No active OTP"}
          </p>
        </Link>

        <button
          type="button"
          onClick={() => setTab("DELIVERED")}
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
        >
          <History className="h-4 w-4 text-violet-600" />
          <p className="text-xs font-bold text-zinc-900">Delivery History</p>
          <p className="text-[11px] text-zinc-500">
            {completedCount} delivered • {failedCount} failed
          </p>
        </button>

        <Link
          href="/delivery/profile"
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
        >
          <User className="h-4 w-4 text-emerald-600" />
          <p className="text-xs font-bold text-zinc-900">My Profile</p>
          <p className="text-[11px] text-zinc-500">Partner KYC &amp; info</p>
        </Link>

        <button
          type="button"
          onClick={() => setShowSupport((s) => !s)}
          className="col-span-2 flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40 sm:col-span-1"
        >
          <Headphones className="h-4 w-4 text-zinc-600" />
          <p className="text-xs font-bold text-zinc-900">Support</p>
          <p className="text-[11px] text-zinc-500">Contact company Admin</p>
        </button>
      </div>

      {showSupport && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
          <p className="font-bold">TRADe Operations Support</p>
          <p className="mt-1 text-emerald-800">
            For OTP regeneration, shop address help, or COD issues, contact Admin Operations directly.
          </p>
        </div>
      )}

      <details className="rounded-2xl border border-emerald-200 bg-white p-4 text-sm text-zinc-700">
        <summary className="cursor-pointer font-bold text-zinc-900">Getting started with deliveries</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed">
          <li>Go online when available and enable alerts if you want notifications.</li>
          <li>Open an assigned pickup, accept it, and travel to the seller.</li>
          <li>Inspect the device, take a photo, and verify the seller pickup OTP.</li>
          <li>Travel to the buyer, collect COD and verify the handover OTP.</li>
          <li>If anything prevents the trip, open the order and report an issue. For returns, photograph the condition and verify the return pickup OTP.</li>
        </ol>
      </details>
      {/* Tabs: Assigned / In Progress / Delivered */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-zinc-900">
          Today&apos;s Assigned Deliveries
        </h2>
        <div className="flex gap-1.5 rounded-xl border border-zinc-200 bg-white p-1">
          {(
            [
              { key: "ASSIGNED", label: `Pending Pickups (${assignedList.length})` },
              {
                key: "IN_PROGRESS",
                label: `In Transit (${inProgressList.length})`,
              },
              { key: "RETURNS", label: `Returns (${returnsList.length})` },
              { key: "DELIVERED", label: `History (${deliveredList.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-emerald-600 text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-xs text-zinc-500">
          No deliveries in this tab right now.
        </div>
      ) : (
        <div className="space-y-4">
          {activeItems.map((ord) => (
            <div
              key={ord.id}
              className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-zinc-100 px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-800">
                      #{ord.orderNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ord.statusBadgeClass}`}
                    >
                      {ord.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : ord.status === "COLLECTED" ||
                        ord.status === "HANDOVER_PENDING" ? (
                        <Truck className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {ord.statusLabel}
                    </span>
                    {Boolean(ord.openIssueCount) && (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        {ord.openIssueCount} Open Issue{ord.openIssueCount! > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 flex items-center gap-1.5 text-base font-bold text-zinc-900">
                    <Package className="h-4 w-4 text-emerald-600" />
                    {ord.productTitle}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {ord.ram} / {ord.storage} • Assigned: {ord.assignedDateFormatted}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] text-zinc-500">COD to Collect</p>
                  <p className="tabular-nums text-base font-bold text-emerald-700">
                    {ord.codAmountFormatted}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-zinc-50 p-3 space-y-1">
                  <p className="font-semibold text-zinc-500">
                    1. Pickup Shop: {ord.sellerShop}
                  </p>
                  <p className="text-zinc-600">{ord.sellerAddress || "—"}</p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {ord.sellerPhone && (
                      <a
                        href={`tel:${ord.sellerPhone}`}
                        className="inline-flex items-center gap-1 font-medium text-zinc-800 underline"
                      >
                        <Phone className="h-3 w-3" />
                        {ord.sellerPhone}
                      </a>
                    )}
                    {ord.sellerMapUrl && (
                      <a
                        href={ord.sellerMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                      >
                        <MapPin className="h-3 w-3" />
                        Get Directions
                      </a>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-zinc-50 p-3 space-y-1">
                  {ord.pickupDone ? (
                    <>
                      <p className="font-semibold text-zinc-500">
                        2. Destination Shop: {ord.buyerShop}
                      </p>
                      <p className="text-zinc-600">{ord.buyerAddress || "—"}</p>
                      <div className="flex flex-wrap gap-3 pt-1">
                        {ord.buyerPhone && (
                          <a
                            href={`tel:${ord.buyerPhone}`}
                            className="inline-flex items-center gap-1 font-medium text-zinc-800 underline"
                          >
                            <Phone className="h-3 w-3" />
                            {ord.buyerPhone}
                          </a>
                        )}
                        {ord.buyerMapUrl && (
                          <a
                            href={ord.buyerMapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                          >
                            <MapPin className="h-3 w-3" />
                            Get Directions
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-start gap-2 text-zinc-500">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-semibold text-zinc-700">
                          2. Destination Shop (Locked)
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Buyer location &amp; contact details unlock after you verify the Seller Pickup OTP.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {ord.status === "PICKUP_ASSIGNED" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                  <div className="flex-1 min-w-[200px]">
                    <DeliveryAcceptSheet
                      orderId={ord.id}
                      orderNumber={ord.orderNumber}
                      sellerShop={ord.sellerShop}
                      sellerAddress={ord.sellerAddress}
                    />
                  </div>
                  <Link
                    href={`/delivery/orders/${ord.id}`}
                    className="rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    View Details
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-end border-t border-zinc-100 pt-3">
                  <Link
                    href={`/delivery/orders/${ord.id}`}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {ord.status === "COMPLETED"
                      ? "View Details"
                      : "Verify OTP & Details →"}
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
