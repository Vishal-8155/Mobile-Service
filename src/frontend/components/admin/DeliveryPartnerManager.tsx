"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Truck, Loader2 } from "lucide-react";

interface PartnerRow {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  password: string | null;
  isActive: boolean;
  _count: { assignedDeliveries: number };
}

export function DeliveryPartnerManager({
  partners,
}: {
  partners: PartnerRow[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{
    username: string;
    password: string;
  } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedCreds(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/delivery-partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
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
      });
      setName("");
      setPhone("");
      setUsername("");
      setPassword("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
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
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <Truck className="h-4 w-4 text-emerald-600" />
          Create Delivery Partner Account
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {createdCreds && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <p className="font-semibold">
              Delivery Partner created! Share these `/delivery/login` credentials:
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
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Partner Name *
            </label>
            <input
              type="text"
              required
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
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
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
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Password (blank = auto)
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Auto-generated"
              className="input"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Create Delivery Partner
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Partner</th>
              <th className="px-4 py-3 font-semibold">User ID</th>
              <th className="px-4 py-3 font-semibold">Password</th>
              <th className="px-4 py-3 font-semibold">Assigned Orders</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {partners.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-zinc-900">{p.name}</p>
                  <p className="text-zinc-500">{p.phone || "—"}</p>
                </td>
                <td className="px-4 py-3 font-mono text-zinc-800">
                  @{p.username}
                </td>
                <td className="px-4 py-3 font-mono text-zinc-700">
                  {p.password || "—"}
                </td>
                <td className="tabular-nums px-4 py-3 text-zinc-700">
                  {p._count.assignedDeliveries}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      p.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {p.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleStatus(p.id, !p.isActive)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    {p.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
            {partners.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No delivery partners created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
