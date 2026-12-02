"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Trash2, Plus } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";

interface AddressItem {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export default function AddressesPage() {
  const { showToast } = useStore();
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Gujarat");
  const [pincode, setPincode] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/account/addresses");
    if (res.ok) {
      const d = await res.json();
      setAddresses(d.addresses ?? []);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label,
        fullName,
        phone,
        line1,
        line2,
        city,
        state,
        pincode,
        isDefault: addresses.length === 0,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not save address", "error");
      return;
    }
    showToast("Address saved");
    setFullName("");
    setPhone("");
    setLine1("");
    setLine2("");
    setCity("");
    setPincode("");
    load();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast("Address removed");
    load();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-zinc-950">Saved Addresses</h1>
          <Link href="/account" className="text-xs font-semibold text-emerald-700 hover:underline">
            ← Back to Account
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            {addresses.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
                No saved addresses yet.
              </div>
            ) : (
              addresses.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase text-emerald-700">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{a.label}</span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-zinc-950">{a.fullName}</div>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} – {a.pincode}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">Mobile: {a.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="rounded-lg p-2 text-zinc-400 hover:text-red-600"
                    aria-label="Delete address"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAdd}
            className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-zinc-950 flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-600" /> Add New Address
            </h2>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (Home / Office)"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Recipient Full Name"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="tel"
              pattern="[6-9][0-9]{9}"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit Mobile Number"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="Flat / House No., Street"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <input
              value={line2}
              onChange={(e) => setLine2(e.target.value)}
              placeholder="Area / Landmark (optional)"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="State"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              required
              pattern="[0-9]{6}"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="6-digit PIN Code"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-zinc-950 py-2.5 text-sm font-bold text-white hover:bg-emerald-600"
            >
              Save Address
            </button>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}
