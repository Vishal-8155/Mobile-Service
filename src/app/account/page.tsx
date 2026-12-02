"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Package, Heart, MapPin, LogOut } from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/format";

export default function AccountPage() {
  const router = useRouter();
  const { user, authLoaded, refreshAuth, showToast } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [stats, setStats] = useState({ totalOrders: 0, totalSpent: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoaded && !user) {
      router.push("/login?redirect=/account");
      return;
    }
    if (user) {
      fetch("/api/account/profile")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.profile) {
            setName(d.profile.name);
            setPhone(d.profile.phone ?? "");
            if (d.profile.customer) {
              setStats({
                totalOrders: d.profile.customer.totalOrders,
                totalSpent: d.profile.customer.totalSpent,
              });
            }
          }
        });
    }
  }, [authLoaded, user, router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Update failed", "error");
        return;
      }
      await refreshAuth();
      showToast("Profile updated");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshAuth();
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">My Account</h1>
            <p className="text-sm text-zinc-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <Link
            href="/account/orders"
            className="rounded-2xl border border-zinc-200 bg-white p-5 hover:border-zinc-950 transition-colors"
          >
            <Package className="h-5 w-5 text-emerald-700 mb-2" />
            <div className="text-lg font-extrabold text-zinc-950">{stats.totalOrders} Orders</div>
            <div className="text-xs text-zinc-500">View orders, warranties &amp; returns →</div>
          </Link>
          <Link
            href="/account/wishlist"
            className="rounded-2xl border border-zinc-200 bg-white p-5 hover:border-zinc-950 transition-colors"
          >
            <Heart className="h-5 w-5 text-rose-600 mb-2" />
            <div className="text-lg font-extrabold text-zinc-950">Saved Wishlist</div>
            <div className="text-xs text-zinc-500">Manage saved smartphones →</div>
          </Link>
          <Link
            href="/account/addresses"
            className="rounded-2xl border border-zinc-200 bg-white p-5 hover:border-zinc-950 transition-colors"
          >
            <MapPin className="h-5 w-5 text-sky-600 mb-2" />
            <div className="text-lg font-extrabold text-zinc-950">Addresses</div>
            <div className="text-xs text-zinc-500">Total Spent: {formatINR(stats.totalSpent)} →</div>
          </Link>
        </div>

        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-zinc-200 bg-white p-6 max-w-xl space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-bold text-zinc-950">
            <User className="h-4 w-4 text-emerald-600" />
            <span>Profile Details</span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
