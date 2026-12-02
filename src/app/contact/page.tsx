"use client";

import React, { useEffect, useState } from "react";
import { PhoneCall, Mail, MapPin, MessageCircle, Send, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { buildWhatsAppLink } from "@/lib/integrations";

export default function ContactPage() {
  const { showToast } = useStore();
  const [settings, setSettings] = useState({
    businessName: "VeriCell",
    contactPhone: "+91 98765 43210",
    whatsappNumber: "919876543210",
    supportEmail: "support@vericell.in",
    address: "402, Tech Plaza, C.G. Road, Navrangpura",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380009",
  });

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [interestedModel, setInterestedModel] = useState("");
  const [message, setMessage] = useState("");
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/settings/public")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          email,
          interestedModel,
          message,
          source: "CONTACT_FORM",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit enquiry", "error");
        return;
      }
      setSubmittedCode(data.enquiry.enquiryNumber);
      showToast("Enquiry submitted! Our sales desk will reach out shortly.");
      setCustomerName("");
      setPhone("");
      setEmail("");
      setInterestedModel("");
      setMessage("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar businessName={settings.businessName} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-2xl mb-10">
          <h1 className="text-3xl font-extrabold text-zinc-950">Contact &amp; Smartphone Enquiry</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Looking for a specific storage variant, live video inspection, or corporate bulk quote? Message our shop specialists directly.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-5 text-sm">
              <div className="flex items-start gap-3">
                <PhoneCall className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-zinc-950">Call Sales Desk</div>
                  <div className="text-zinc-600">{settings.contactPhone}</div>
                  <div className="text-xs text-zinc-400">Mon–Sat, 10:00 AM – 8:00 PM IST</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-zinc-950">Email Support</div>
                  <div className="text-zinc-600">{settings.supportEmail}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-zinc-950">Inspection Hub</div>
                  <div className="text-zinc-600">
                    {settings.address}, {settings.city}, {settings.state} – {settings.pincode}
                  </div>
                </div>
              </div>
              <a
                href={buildWhatsAppLink(
                  settings.whatsappNumber,
                  `Hi ${settings.businessName}, I have an enquiry about buying a pre-owned smartphone.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Chat Instantly on WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
              {submittedCode && (
                <div className="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-sm text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span>
                    Enquiry logged with reference <strong className="font-mono">{submittedCode}</strong>. Our team will contact you shortly.
                  </span>
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Your Name</label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      10-Digit Mobile Number
                    </label>
                    <input
                      required
                      type="tel"
                      pattern="[6-9][0-9]{9}"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Interested Smartphone Model
                    </label>
                    <input
                      value={interestedModel}
                      onChange={(e) => setInterestedModel(e.target.value)}
                      placeholder="e.g. iPhone 15 Pro 256GB"
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Message</label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us your budget, preferred condition, or questions..."
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? "Submitting..." : "Send Enquiry"}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
