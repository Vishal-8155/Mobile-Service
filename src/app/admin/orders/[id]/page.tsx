"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Printer, ArrowLeft, CheckCircle2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN, formatINR } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  shippingName: string;
  shippingPhone: string;
  shippingEmail: string | null;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  internalNotes: string | null;
  assignedEmployeeId: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    specsSummary: string | null;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    warrantyMonths: number;
    inventoryUnit: { unitCode: string; imei: string } | null;
  }>;
  delivery: {
    id: string;
    status: string;
    assignedStaffId: string | null;
    courierName: string | null;
    trackingNumber: string | null;
  } | null;
  returns: Array<{ id: string; reason: string; status: string; createdAt: string }>;
  refunds: Array<{ id: string; amount: number; status: string; referenceId: string | null }>;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { showToast } = useStore();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [employees, setEmployees] = useState<
    Array<{ id: string; name: string; roleDisplayName: string }>
  >([]);

  const [status, setStatus] = useState("");
  const [assignedEmployeeId, setAssignedEmployeeId] = useState("");
  const [deliveryStaffId, setDeliveryStaffId] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [notifyWhatsApp, setNotifyWhatsApp] = useState(false);

  const loadOrder = useCallback(async () => {
    const res = await fetch(`/api/admin/orders/${params.id}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setOrder(d.order);
      setEmployees(d.employees ?? []);
      setStatus(d.order.status);
      setAssignedEmployeeId(d.order.assignedEmployeeId ?? "");
      setDeliveryStaffId(d.order.delivery?.assignedStaffId ?? "");
      setCourierName(d.order.delivery?.courierName ?? "");
      setTrackingNumber(d.order.delivery?.trackingNumber ?? "");
      setInternalNotes(d.order.internalNotes ?? "");
    }
  }, [params.id]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOrder();
    }, 0);
    return () => clearTimeout(t);
  }, [loadOrder]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/orders/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        assignedEmployeeId: assignedEmployeeId || null,
        deliveryStaffId: deliveryStaffId || null,
        courierName,
        trackingNumber,
        internalNotes,
        notifyWhatsApp,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Update failed", "error");
      return;
    }
    if (d.whatsappResult && !d.whatsappResult.sent) {
      showToast(`Order updated. WhatsApp notice: ${d.whatsappResult.reason}`);
    } else {
      showToast("Order updated");
    }
    loadOrder();
  };

  const handleRecordRefund = async () => {
    if (!order) return;
    const ref = window.prompt("Enter Razorpay / Bank / UPI Refund Reference ID:");
    if (!ref) return;
    const res = await fetch(`/api/admin/orders/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_REFUND",
        amount: order.totalAmount,
        referenceId: ref,
        returnRequestId: order.returns[0]?.id,
      }),
    });
    if (res.ok) {
      showToast("Refund recorded");
      loadOrder();
    } else {
      const d = await res.json();
      showToast(d.error || "Refund failed", "error");
    }
  };

  return (
    <AdminShell
      title={order ? `Order ${order.orderNumber}` : "Order Details"}
      subtitle={order ? `Placed ${formatDateTimeIN(order.createdAt)}` : ""}
      actions={
        <div className="flex items-center gap-2 print:hidden">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save Invoice PDF
          </button>
        </div>
      }
    >
      {!order ? (
        <div className="p-8 text-sm text-zinc-500">Loading order...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Invoice & Items */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-5">
              <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Tax Invoice / Order Summary
                  </div>
                  <div className="text-xl font-extrabold font-mono text-zinc-950 mt-0.5">
                    {order.orderNumber}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold text-zinc-900">{order.paymentMethod}</div>
                  <div className="text-zinc-500">Payment: {order.paymentStatus}</div>
                </div>
              </div>

              <div className="text-xs space-y-1">
                <div className="font-bold text-zinc-950 text-sm">{order.shippingName}</div>
                <div className="text-zinc-600">
                  {order.shippingLine1}
                  {order.shippingLine2 ? `, ${order.shippingLine2}` : ""}
                </div>
                <div className="text-zinc-600">
                  {order.shippingCity}, {order.shippingState} – {order.shippingPincode}
                </div>
                <div className="text-zinc-600">
                  Phone: {order.shippingPhone} {order.shippingEmail ? `• ${order.shippingEmail}` : ""}
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4 space-y-3">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs border-b border-zinc-100 pb-2.5">
                    <div>
                      <div className="font-bold text-zinc-950 text-sm">{item.productTitle}</div>
                      <div className="text-zinc-500">{item.specsSummary}</div>
                      {item.inventoryUnit && (
                        <div className="font-mono text-[11px] text-zinc-500 mt-0.5">
                          Unit: {item.inventoryUnit.unitCode} • IMEI: {item.inventoryUnit.imei}
                        </div>
                      )}
                    </div>
                    <div className="text-right font-bold tabular-nums text-sm">
                      {formatINR(item.totalPrice)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-xs pt-2">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold">{formatINR(order.subtotal)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums font-semibold">-{formatINR(order.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>Shipping</span>
                  <span className="tabular-nums font-semibold">{formatINR(order.shippingFee)}</span>
                </div>
                <div className="flex justify-between text-zinc-500">
                  <span>Included GST Component</span>
                  <span className="tabular-nums">{formatINR(order.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-zinc-950 border-t border-zinc-100 pt-2">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
                </div>
              </div>
            </div>

            {order.returns.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
                <div className="text-sm font-bold text-amber-950">Return Requests</div>
                {order.returns.map((r) => (
                  <div key={r.id} className="text-xs text-amber-900 flex items-center justify-between">
                    <span>
                      <strong>{r.status}:</strong> {r.reason}
                    </span>
                    <button
                      type="button"
                      onClick={handleRecordRefund}
                      className="rounded-lg bg-zinc-950 px-3 py-1.5 font-bold text-white"
                    >
                      Record Refund
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Processing Controls */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 h-fit print:hidden"
          >
            <h2 className="text-base font-bold text-zinc-950">Fulfillment &amp; Assignment</h2>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Order Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white"
              >
                {[
                  "ORDER_PLACED",
                  "PAYMENT_CONFIRMED",
                  "PROCESSING",
                  "QUALITY_CHECK",
                  "PACKED",
                  "SHIPPED",
                  "OUT_FOR_DELIVERY",
                  "DELIVERED",
                  "CANCELLED",
                  "RETURN_REQUESTED",
                  "RETURNED",
                  "REFUNDED",
                ].map((s) => (
                  <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Assigned Order Manager / Sales Staff
              </label>
              <select
                value={assignedEmployeeId}
                onChange={(e) => setAssignedEmployeeId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.roleDisplayName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Assigned Delivery Staff
              </label>
              <select
                value={deliveryStaffId}
                onChange={(e) => setDeliveryStaffId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.roleDisplayName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Courier</label>
                <input
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="BlueDart / Delhivery"
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tracking #</label>
                <input
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="AWB123456"
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Internal Notes</label>
              <textarea
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyWhatsApp}
                onChange={(e) => setNotifyWhatsApp(e.target.checked)}
              />
              <span>Send WhatsApp status notification (requires Cloud API credentials)</span>
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600"
            >
              <CheckCircle2 className="h-4 w-4" /> Save Order Changes
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
