"use client";

import React, { useEffect, useState } from "react";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/store/StoreProvider";

interface IntegrationItem {
  configured: boolean;
  label: string;
  requiredEnv: string[];
}

export default function AdminSettingsPage() {
  const { showToast } = useStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [integrations, setIntegrations] = useState<Record<string, IntegrationItem>>({});

  const [form, setForm] = useState({
    businessName: "",
    tagline: "",
    contactPhone: "",
    whatsappNumber: "",
    supportEmail: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    gstNumber: "",
    announcementText: "",
    announcementActive: true,
    heroBadge: "",
    heroTitle: "",
    heroSubtitle: "",
    shippingFee: 99,
    freeShippingAbove: 10000,
    codEnabled: true,
    codFee: 99,
    warrantyPolicyText: "",
    returnPolicyText: "",
    termsText: "",
    privacyPolicyText: "",
  });

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) {
          setForm({
            ...d.settings,
            gstNumber: d.settings.gstNumber ?? "",
          });
        }
        if (d?.integrations) setIntegrations(d.integrations);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        showToast("Website settings updated! Changes are live on the storefront.");
      } else {
        showToast("Failed to save settings", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Website & Business Settings"
      subtitle="Control branding, hero campaign, shipping/COD rules, policies, and check API integrations"
    >
      {loading ? (
        <div className="p-8 text-sm text-zinc-500">Loading settings...</div>
      ) : (
        <div className="space-y-6">
          {/* External Integrations Status */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="text-sm font-bold text-zinc-950 mb-4">External Service Integrations</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(integrations).map(([key, item]) => (
                <div key={key} className="rounded-xl border border-zinc-200 p-3.5 text-xs">
                  <div className="flex items-center justify-between font-bold text-zinc-900">
                    <span>{item.label}</span>
                    {item.configured ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-500" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold">
                    {item.configured ? (
                      <span className="text-emerald-700">Connected</span>
                    ) : (
                      <span className="text-amber-700">Awaiting Env Keys</span>
                    )}
                  </div>
                  <div className="mt-1.5 text-[10px] font-mono text-zinc-400">
                    {item.requiredEnv.join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold text-zinc-950">Brand &amp; Contact Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Business Name</label>
                  <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Tagline</label>
                  <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">GST Number</label>
                  <input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Contact Phone</label>
                  <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">WhatsApp Number (with 91)</label>
                  <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Support Email</label>
                  <input value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-zinc-700 mb-1">Address</label>
                  <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">City / State / PIN</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-zinc-200 px-2 py-2 text-xs" />
                    <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-zinc-200 px-2 py-2 text-xs" />
                    <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="rounded-xl border border-zinc-200 px-2 py-2 text-xs" />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold text-zinc-950">Homepage Banner &amp; Shipping / COD</h2>
              <div className="space-y-3 text-xs">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={form.announcementActive} onChange={(e) => setForm({ ...form, announcementActive: e.target.checked })} />
                  <span>Show Top Announcement Bar</span>
                </label>
                <input value={form.announcementText} onChange={(e) => setForm({ ...form, announcementText: e.target.value })} placeholder="Announcement Bar Text" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                <input value={form.heroTitle} onChange={(e) => setForm({ ...form, heroTitle: e.target.value })} placeholder="Hero Title" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-bold" />
                <textarea rows={2} value={form.heroSubtitle} onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })} placeholder="Hero Subtitle" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Shipping Fee (₹)</label>
                    <input type="number" value={form.shippingFee} onChange={(e) => setForm({ ...form, shippingFee: Number(e.target.value) })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Free Shipping Above (₹)</label>
                    <input type="number" value={form.freeShippingAbove} onChange={(e) => setForm({ ...form, freeShippingAbove: Number(e.target.value) })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">COD Fee (₹)</label>
                    <input type="number" value={form.codFee} onChange={(e) => setForm({ ...form, codFee: Number(e.target.value) })} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={form.codEnabled} onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })} />
                      <span>Enable Cash on Delivery</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-zinc-950">Store Policies</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Warranty Policy</label>
                  <textarea rows={4} value={form.warrantyPolicyText} onChange={(e) => setForm({ ...form, warrantyPolicyText: e.target.value })} className="w-full rounded-xl border border-zinc-200 p-3" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Return Policy</label>
                  <textarea rows={4} value={form.returnPolicyText} onChange={(e) => setForm({ ...form, returnPolicyText: e.target.value })} className="w-full rounded-xl border border-zinc-200 p-3" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Terms &amp; Conditions</label>
                  <textarea rows={4} value={form.termsText} onChange={(e) => setForm({ ...form, termsText: e.target.value })} className="w-full rounded-xl border border-zinc-200 p-3" />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Privacy Policy</label>
                  <textarea rows={4} value={form.privacyPolicyText} onChange={(e) => setForm({ ...form, privacyPolicyText: e.target.value })} className="w-full rounded-xl border border-zinc-200 p-3" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Saving..." : "Save All Settings"}</span>
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
