"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, MessageSquareMore } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateIN } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface EnquiryRow {
  id: string;
  enquiryNumber: string;
  customerName: string;
  phone: string;
  interestedModel: string | null;
  source: string;
  status: string;
  followUpDate: string | null;
  createdAt: string;
  assignedTo: { user: { name: string } } | null;
}

export default function AdminEnquiriesPage() {
  const { showToast } = useStore();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [stats, setStats] = useState({ totalCount: 0, convertedCount: 0, conversionRate: 0 });
  const [addOpen, setAddOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [interestedModel, setInterestedModel] = useState("");
  const [source, setSource] = useState("PHONE_CALL");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ status: statusFilter });
    if (q.trim()) qs.set("q", q.trim());
    const res = await fetch(`/api/admin/enquiries?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setEnquiries(d.enquiries ?? []);
      if (d.stats) setStats(d.stats);
    }
  }, [statusFilter, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerName, phone, interestedModel, source, message }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Failed to log lead", "error");
      return;
    }
    showToast(`Logged enquiry ${d.enquiry.enquiryNumber}`);
    setAddOpen(false);
    setCustomerName("");
    setPhone("");
    setInterestedModel("");
    setMessage("");
    load();
  };

  return (
    <AdminShell
      title="Enquiry & Lead CRM"
      subtitle="Track walk-ins, WhatsApp leads, website forms, and follow-up reminders"
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
        >
          <Plus className="h-3.5 w-3.5" /> Log Lead
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-xs font-semibold text-zinc-500">Total Enquiries</div>
          <div className="mt-1 text-2xl font-extrabold text-zinc-950">{stats.totalCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-xs font-semibold text-zinc-500">Converted Sales</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{stats.convertedCount}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-xs font-semibold text-zinc-500">Conversion Rate</div>
          <div className="mt-1 text-2xl font-extrabold text-zinc-950">{stats.conversionRate}%</div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto">
          {["ALL", "NEW", "CONTACTED", "INTERESTED", "NEGOTIATION", "CONVERTED", "NOT_INTERESTED", "LOST"].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold border ${
                  statusFilter === st
                    ? "bg-zinc-950 text-white border-zinc-950"
                    : "bg-white text-zinc-600 border-zinc-200"
                }`}
              >
                {st.replaceAll("_", " ")}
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
            placeholder="Search lead..."
            className="w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
              <tr>
                <th className="px-4 py-3">Lead #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Interested Model</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Follow-Up</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {enquiries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-zinc-400">No enquiries found.</td>
                </tr>
              ) : (
                enquiries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-mono font-bold text-zinc-950">{e.enquiryNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{e.customerName}</div>
                      <div className="text-[11px] text-zinc-500">{e.phone}</div>
                    </td>
                    <td className="px-4 py-3">{e.interestedModel || "General"}</td>
                    <td className="px-4 py-3">{e.source.replaceAll("_", " ")}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold">
                        {e.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-500">{formatDateIN(e.followUpDate)}</td>
                    <td className="px-4 py-3">{e.assignedTo?.user.name || "Unassigned"}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/enquiries/${e.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-semibold hover:bg-zinc-50"
                      >
                        <MessageSquareMore className="h-3.5 w-3.5" /> Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-base font-bold text-zinc-950">Log Phone / WhatsApp Lead</h2>
            <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer Name" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <input required pattern="[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Mobile Number" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <input value={interestedModel} onChange={(e) => setInterestedModel(e.target.value)} placeholder="Interested Model (e.g. iPhone 15 Pro)" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <select value={source} onChange={(e) => setSource(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
              <option value="PHONE_CALL">Phone Call</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="WEBSITE_CHAT">Website Chat</option>
              <option value="CONTACT_FORM">Walk-in / Contact</option>
            </select>
            <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Lead requirement & notes..." className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white">Create Lead</button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
