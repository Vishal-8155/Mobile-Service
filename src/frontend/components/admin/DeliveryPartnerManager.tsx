"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Truck, Loader2, Search, Eye, RefreshCw, KeyRound, Copy } from "lucide-react";
import { CameraSelfieCapture } from "@/frontend/components/admin/CameraSelfieCapture";
import {
  BLOOD_GROUPS,
  isValidIndianMobile,
  isValidPersonOrShopName,
  normalizeIndianMobile,
} from "@/backend/lib/validation";

function generateStrongPasswordClient(length = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "Trd@";
  for (let i = 0; i < Math.max(8, length - 4); i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

interface PartnerRow {
  id: string;
  partnerCode: string;
  name: string;
  username: string;
  phone: string | null;
  altPhone: string | null;
  email: string | null;
  address: string | null;
  city: string;
  bloodGroup: string | null;
  livePhoto: string | null;
  password: string | null;
  isActive: boolean;
  isOnline: boolean;
  completedTrips: number;
  activeTrips: number;
  failedTrips?: number;
  openIssues?: number;
  totalTrips: number;
  performancePct: number;
}

function PerformanceMeter({ pct }: { pct: number }) {
  const filledSegments = Math.max(0, Math.min(10, Math.round(pct / 10)));
  const barColor =
    pct >= 80 ? "bg-emerald-500" : pct >= 55 ? "bg-lime-500" : "bg-amber-500";
  return (
    <div className="inline-flex items-center gap-2">
      <div className="flex gap-0.5">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className={`h-3.5 w-1.5 rounded-[2px] ${
              i < filledSegments ? barColor : "bg-zinc-200"
            }`}
          />
        ))}
      </div>
      <span className="tabular-nums text-xs font-semibold text-zinc-700">
        {pct}%
      </span>
    </div>
  );
}

export function DeliveryPartnerManager({
  partners,
}: {
  partners: PartnerRow[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">(
    "ALL"
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [livePhoto, setLivePhoto] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    username: string;
    password: string;
    label?: string;
  } | null>(null);

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (statusFilter === "ACTIVE" && !p.isActive) return false;
      if (statusFilter === "PAUSED" && p.isActive) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.partnerCode.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q)
      );
    });
  }, [partners, search, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedCreds(null);

    if (!isValidPersonOrShopName(name)) {
      setError("Enter a valid delivery partner name (at least 2 letters).");
      return;
    }
    const cleanPhone = normalizeIndianMobile(phone);
    if (!isValidIndianMobile(cleanPhone)) {
      setError("Enter a valid 10-digit mobile number (starting with 6–9).");
      return;
    }
    const cleanAlt = altPhone.trim() ? normalizeIndianMobile(altPhone) : "";
    if (cleanAlt && !isValidIndianMobile(cleanAlt)) {
      setError("Enter a valid 10-digit alternate mobile number (starting with 6–9).");
      return;
    }
    if (cleanAlt && cleanAlt === cleanPhone) {
      setError("Alternate mobile number must be different from primary mobile.");
      return;
    }
    if (password.trim() && password.trim().length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/delivery-partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: cleanPhone,
          altPhone: cleanAlt || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          bloodGroup: bloodGroup || undefined,
          livePhoto: livePhoto || undefined,
          username: username.trim() || undefined,
          password: password.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create delivery partner");
        return;
      }
      setCreatedCreds({
        username: json.partner.username,
        password: json.password,
        label: "Delivery Partner created! Share these `/delivery/login` credentials:",
      });
      setName("");
      setPhone("");
      setAltPhone("");
      setEmail("");
      setAddress("");
      setBloodGroup("");
      setLivePhoto("");
      setUsername("");
      setPassword("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegeneratePartnerPassword(partnerId: string) {
    setListError(null);
    setResettingId(partnerId);
    try {
      const res = await fetch(
        `/api/admin/delivery-partners/${partnerId}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setListError(json.error || "Failed to regenerate password");
        return;
      }
      setCreatedCreds({
        username: json.username,
        password: json.password,
        label: "New password generated (shown once — previous sessions revoked):",
      });
      router.refresh();
    } catch {
      setListError("Network error while regenerating password");
    } finally {
      setResettingId(null);
    }
  }

  async function toggleStatus(id: string, isActive: boolean) {
    await fetch("/api/admin/delivery-partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <details className="rounded-2xl border border-zinc-200 bg-white p-5" open>
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-zinc-900">
          <span className="inline-flex items-center gap-2">
            <Truck className="h-4 w-4 text-emerald-600" />
            Create Delivery Partner Account
          </span>
          <span className="text-xs font-medium text-zinc-500">Toggle form</span>
        </summary>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {createdCreds && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <div>
                <p className="font-semibold">
                  {createdCreds.label ||
                    "Delivery Partner created! Share these `/delivery/login` credentials:"}
                </p>
                <p className="mt-1">
                  User ID:{" "}
                  <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-zinc-900">
                    {createdCreds.username}
                  </code>{" "}
                  • Password:{" "}
                  <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-zinc-900">
                    {createdCreds.password}
                  </code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    .writeText(
                      `User ID: ${createdCreds.username}\nPassword: ${createdCreds.password}`
                    )
                    .then(() => {
                      setCopiedCreds(true);
                      setTimeout(() => setCopiedCreds(false), 2000);
                    })
                    .catch(() => {});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedCreds ? "Copied" : "Copy"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Partner Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ramesh Kumar"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Mobile Number *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                minLength={10}
                maxLength={13}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Alternative Mobile Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
                placeholder="97XXXXXXXX"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rider@gmail.com"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="input"
              >
                <option value="">Select Blood Group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Address / City
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, City, Pincode"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                User ID (blank = auto)
              </label>
              <input
                type="text"
                pattern="^$|^[a-z0-9_]{3,30}$"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="del_ramesh"
                className="input font-mono"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-700">
                  Password (blank = auto)
                </label>
                <button
                  type="button"
                  onClick={() => setPassword(generateStrongPasswordClient())}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Regenerate
                </button>
              </div>
              <input
                type="text"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Auto-generated or click Regenerate"
                className="input font-mono"
              />
            </div>
          </div>

          <CameraSelfieCapture value={livePhoto} onChange={setLivePhoto} />

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create Delivery Partner
          </button>
        </form>
      </details>

      {listError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {listError}
        </div>
      )}

      {createdCreds && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div>
            <p className="font-semibold">
              {createdCreds.label || "Rider Credentials (shown once):"}
            </p>
            <p className="mt-1 font-mono">
              User ID: <strong>@{createdCreds.username}</strong> • Password:{" "}
              <strong>{createdCreds.password}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreatedCreds(null)}
            className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search + Filter bar matching Foodvoo-style Partners table */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Partners"
            className="input !pl-8"
          />
        </div>
        <select
          aria-label="Filter partners by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "PAUSED")
          }
          className="input !w-auto min-w-[140px]"
        >
          <option value="ALL">All Partners ({partners.length})</option>
          <option value="ACTIVE">Active</option>
          <option value="PAUSED">Paused</option>
        </select>
      </div>

      {/* Mobile & Tablet Stacked Cards */}
      <div className="space-y-3 lg:hidden">
        {filteredPartners.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500">
            No delivery partners match your filter.
          </div>
        ) : (
          filteredPartners.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {p.livePhoto ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={p.livePhoto}
                      alt={p.name}
                      className="h-9 w-9 shrink-0 rounded-full border border-zinc-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-600">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">{p.name}</p>
                    <p className="font-mono text-[11px] text-zinc-500">
                      @{p.username} • {p.city}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    p.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {p.isActive ? "Active" : "Paused"}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                <span>
                  Trips: <strong className="text-zinc-900">{p.completedTrips}</strong> • Active:{" "}
                  <strong className="text-zinc-900">{p.activeTrips}</strong>
                  {(p.failedTrips ?? 0) > 0 && (
                    <>
                      {" "}
                      • Failed:{" "}
                      <strong className="text-rose-700">{p.failedTrips}</strong>
                    </>
                  )}
                  {(p.openIssues ?? 0) > 0 && (
                    <>
                      {" "}
                      • Issues:{" "}
                      <strong className="text-amber-700">{p.openIssues}</strong>
                    </>
                  )}
                </span>
                <PerformanceMeter pct={p.performancePct} />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-2.5">
                <Link
                  href={`/admin/delivery/${p.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View
                </Link>
                <button
                  type="button"
                  disabled={resettingId === p.id}
                  onClick={() => handleRegeneratePartnerPassword(p.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {resettingId === p.id ? "Resetting..." : "New Password"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatus(p.id, !p.isActive)}
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  {p.isActive ? "Pause" : "Activate"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white lg:block">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Partner</th>
              <th className="px-4 py-3 font-semibold">City</th>
              <th className="px-4 py-3 font-semibold">Completed Trips</th>
              <th className="px-4 py-3 font-semibold">Active Orders</th>
              <th className="px-4 py-3 font-semibold">Performance</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Credentials</th>
              <th className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filteredPartners.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-50/70">
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    {p.livePhoto ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={p.livePhoto}
                        alt={p.name}
                        className="h-9 w-9 shrink-0 rounded-full border border-zinc-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-600">
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-zinc-900">{p.name}</p>
                      <p className="font-mono text-[10px] text-zinc-400">
                        {p.partnerCode}
                        {p.bloodGroup ? ` • ${p.bloodGroup}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-zinc-700">{p.city}</td>
                <td className="tabular-nums px-4 py-3.5 font-medium text-zinc-900">
                  {p.completedTrips.toLocaleString("en-IN")}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-zinc-700">
                  <span>{p.activeTrips}</span>
                  {(p.failedTrips ?? 0) > 0 && (
                    <span className="ml-1.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                      {p.failedTrips} failed
                    </span>
                  )}
                  {(p.openIssues ?? 0) > 0 && (
                    <span className="ml-1.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      {p.openIssues} issue{(p.openIssues ?? 0) > 1 ? "s" : ""}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <PerformanceMeter pct={p.performancePct} />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        p.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {p.isActive ? "Active" : "Paused"}
                    </span>
                    {p.isActive && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          p.isOnline
                            ? "border-emerald-200 bg-white text-emerald-700"
                            : "border-zinc-200 bg-zinc-50 text-zinc-500"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            p.isOnline ? "bg-emerald-500" : "bg-zinc-400"
                          }`}
                        />
                        {p.isOnline ? "Online" : "Offline"}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono text-[11px] text-zinc-700">
                  <p>@{p.username}</p>
                  <p className="text-zinc-500">{p.password || "—"}</p>
                </td>
                <td className="px-4 py-3.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <Link
                      href={`/admin/delivery/${p.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-100"
                    >
                      <Eye className="h-3 w-3" />
                      View
                    </Link>
                    <button
                      type="button"
                      disabled={resettingId === p.id}
                      onClick={() => handleRegeneratePartnerPassword(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                    >
                      <KeyRound className="h-3 w-3" />
                      {resettingId === p.id ? "..." : "New Password"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(p.id, !p.isActive)}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-100"
                    >
                      {p.isActive ? "Pause" : "Activate"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredPartners.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                  No delivery partners match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
