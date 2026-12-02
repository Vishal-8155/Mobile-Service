"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck, Upload, CheckCircle2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface DeliveryRow {
  id: string;
  status: string;
  courierName: string | null;
  trackingNumber: string | null;
  estimatedDate: string | null;
  proofUrl: string | null;
  notes: string | null;
  assignedStaff: { id: string; user: { name: string } } | null;
  order: {
    id: string;
    orderNumber: string;
    shippingName: string;
    shippingPhone: string;
    shippingLine1: string;
    shippingCity: string;
    shippingState: string;
    shippingPincode: string;
    totalAmount: number;
    paymentMethod: string;
  };
}

export default function AdminDeliveriesPage() {
  const { showToast } = useStore();
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; roleDisplayName: string }>>([]);
  const [canViewAll, setCanViewAll] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/deliveries", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setDeliveries(d.deliveries ?? []);
      setStaff(d.staff ?? []);
      setCanViewAll(Boolean(d.canViewAll));
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const updateDelivery = async (deliveryId: string, patch: Record<string, unknown>) => {
    const res = await fetch("/api/admin/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryId, ...patch }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast("Delivery updated");
      load();
    } else {
      showToast(d.error || "Update failed", "error");
    }
  };

  const handleProofUpload = async (deliveryId: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const up = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const ud = await up.json();
    if (!up.ok) {
      showToast(ud.error || "Upload failed", "error");
      return;
    }
    await updateDelivery(deliveryId, { proofUrl: ud.url, status: "DELIVERED" });
  };

  return (
    <AdminShell
      title="Delivery Management"
      subtitle={
        canViewAll
          ? "Assign staff, update AWB tracking, and verify delivery proof"
          : "Showing deliveries assigned to you"
      }
    >
      {deliveries.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <Truck className="mx-auto h-10 w-10 text-zinc-300" />
          <p className="mt-3 text-sm text-zinc-500">No deliveries queued right now.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {deliveries.map((del) => (
            <div key={del.id} className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-3">
                <div>
                  <div className="font-mono text-sm font-extrabold text-zinc-950">
                    {del.order.orderNumber}
                  </div>
                  <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                    {del.order.shippingName} • {del.order.shippingPhone}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {del.order.shippingLine1}, {del.order.shippingCity}, {del.order.shippingState} –{" "}
                    {del.order.shippingPincode}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold text-zinc-950 tabular-nums">
                    {formatINR(del.order.totalAmount)} ({del.order.paymentMethod})
                  </div>
                  <div className="text-zinc-500">Est: {formatDateIN(del.estimatedDate)}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {canViewAll && (
                  <div>
                    <label className="block font-semibold text-zinc-500 mb-1">Assign Staff</label>
                    <select
                      value={del.assignedStaff?.id ?? ""}
                      onChange={(e) =>
                        updateDelivery(del.id, { assignedStaffId: e.target.value || null })
                      }
                      className="w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2"
                    >
                      <option value="">Unassigned</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.roleDisplayName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-zinc-500 mb-1">Delivery Status</label>
                  <select
                    value={del.status}
                    onChange={(e) => updateDelivery(del.id, { status: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 font-semibold"
                  >
                    {[
                      "PENDING",
                      "ASSIGNED",
                      "PICKED_UP",
                      "IN_TRANSIT",
                      "OUT_FOR_DELIVERY",
                      "DELIVERED",
                      "FAILED",
                    ].map((st) => (
                      <option key={st} value={st}>{st.replaceAll("_", " ")}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-500 mb-1">Tracking Info</label>
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono">
                    {del.courierName || "In-house"} • {del.trackingNumber || "No AWB"}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-500 mb-1">Proof of Delivery</label>
                  {del.proofUrl ? (
                    <a
                      href={del.proofUrl}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 font-semibold text-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> View Proof
                    </a>
                  ) : (
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 font-semibold cursor-pointer hover:bg-zinc-50">
                      <Upload className="h-3.5 w-3.5" /> Upload POD
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleProofUpload(del.id, f);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
