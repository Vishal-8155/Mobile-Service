"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeIN } from "@/lib/format";
import { useStore } from "@/components/store/StoreProvider";

interface EnquiryDetail {
  id: string;
  enquiryNumber: string;
  customerName: string;
  phone: string;
  email: string | null;
  interestedModel: string | null;
  message: string | null;
  source: string;
  status: string;
  assignedToId: string | null;
  followUpDate: string | null;
  internalNotes: string | null;
  followUps: Array<{
    id: string;
    note: string;
    statusAtTime: string | null;
    createdAt: string;
    employee: { user: { name: string } } | null;
  }>;
}

export default function AdminEnquiryDetailPage() {
  const params = useParams<{ id: string }>();
  const { showToast } = useStore();
  const [enquiry, setEnquiry] = useState<EnquiryDetail | null>(null);
  const [employees, setEmployees] = useState<Array<{ id: string; name: string; role: string }>>([]);

  const [status, setStatus] = useState("NEW");
  const [assignedToId, setAssignedToId] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/enquiries/${params.id}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setEnquiry(d.enquiry);
      setEmployees(d.employees ?? []);
      setStatus(d.enquiry.status);
      setAssignedToId(d.enquiry.assignedToId ?? "");
      setFollowUpDate(d.enquiry.followUpDate ? d.enquiry.followUpDate.slice(0, 10) : "");
      setInternalNotes(d.enquiry.internalNotes ?? "");
    }
  }, [params.id]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/enquiries/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        assignedToId: assignedToId || null,
        followUpDate: followUpDate || null,
        followUpNote,
        internalNotes,
      }),
    });
    if (res.ok) {
      showToast("Enquiry updated");
      setFollowUpNote("");
      load();
    } else {
      showToast("Update failed", "error");
    }
  };

  return (
    <AdminShell
      title={enquiry ? `Lead ${enquiry.enquiryNumber}` : "Lead Details"}
      actions={
        <Link href="/admin/enquiries" className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Link>
      }
    >
      {!enquiry ? (
        <div className="p-8 text-sm text-zinc-500">Loading enquiry...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3 text-sm">
              <div className="font-bold text-lg text-zinc-950">{enquiry.customerName}</div>
              <div className="text-zinc-600">
                Phone: {enquiry.phone} {enquiry.email ? `• ${enquiry.email}` : ""}
              </div>
              <div className="text-zinc-600">
                Interested Model: <strong>{enquiry.interestedModel || "General Enquiry"}</strong> ({enquiry.source})
              </div>
              <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 text-zinc-800">
                {enquiry.message}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-bold text-zinc-950 mb-4">Follow-Up History</h2>
              {enquiry.followUps.length === 0 ? (
                <p className="text-xs text-zinc-400">No follow-up notes logged yet.</p>
              ) : (
                <div className="space-y-3">
                  {enquiry.followUps.map((f) => (
                    <div key={f.id} className="border-l-2 border-emerald-600 pl-3 text-xs">
                      <div className="font-bold text-zinc-900">
                        {f.employee?.user.name || "Staff"} • {f.statusAtTime}
                      </div>
                      <div className="text-zinc-700 mt-0.5">{f.note}</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">{formatDateTimeIN(f.createdAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleUpdate} className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 h-fit">
            <h2 className="text-base font-bold text-zinc-950">Update Lead &amp; Add Follow-Up</h2>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
                {["NEW", "CONTACTED", "INTERESTED", "NEGOTIATION", "CONVERTED", "NOT_INTERESTED", "LOST"].map((s) => (
                  <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Assign Employee</label>
              <select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
                <option value="">Unassigned</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Follow-up Reminder Date</label>
              <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Log Follow-Up Call / Message Note</label>
              <textarea rows={3} value={followUpNote} onChange={(e) => setFollowUpNote(e.target.value)} placeholder="Customer asked for live battery screenshot..." className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Pinned Internal Notes</label>
              <textarea rows={2} value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3 text-sm font-bold text-white hover:bg-emerald-600">
              <Send className="h-4 w-4" /> Save Lead Update
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
