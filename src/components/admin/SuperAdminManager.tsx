"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldPlus } from "lucide-react";

export function SuperAdminManager({
  admins,
}: {
  admins: {
    id: string;
    name: string;
    username: string;
    isActive: boolean;
  }[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{
    username: string;
    password?: string;
  } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedCreds(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/super-admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          password: password.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create Super Admin");
        return;
      }
      setCreatedCreds({
        username: json.admin.username,
        password: json.generatedPassword,
      });
      setName("");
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
    await fetch("/api/admin/super-admins", {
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
          <ShieldPlus className="h-4 w-4 text-emerald-600" />
          Create Super Admin Credentials
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {createdCreds && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <p className="font-semibold">
              Super Admin created: <code className="font-mono">{createdCreds.username}</code>
            </p>
            {createdCreds.password && (
              <p className="mt-1">
                One-time password:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-zinc-900">
                  {createdCreds.password}
                </code>
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Super Admin Name"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Username
            </label>
            <input
              type="text"
              required
              pattern="^[a-z0-9_]{3,30}$"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder="ops_manager"
              className="input font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Password (blank = auto-generate)
            </label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Auto-generated if blank"
              className="input"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Super Admin"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Username</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-semibold text-zinc-900">{a.name}</td>
                <td className="px-4 py-3 font-mono text-zinc-700">@{a.username}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      a.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {a.isActive ? "Active" : "Disabled"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleStatus(a.id, !a.isActive)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    {a.isActive ? "Disable" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
            {admins.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                  No Super Admins created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
