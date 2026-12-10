"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, ShieldPlus } from "lucide-react";

interface StaffAccount {
  id: string;
  name: string;
  username: string;
  isActive: boolean;
}

export function SuperAdminManager({
  owners,
  admins,
}: {
  owners: StaffAccount[];
  admins: StaffAccount[];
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

  const [editingId, setEditingId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<string | null>(null);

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
        setError(json.error || "Failed to create Admin");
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

  async function handleChangePassword(id: string) {
    if (newPassword.trim().length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }
    setError(null);
    setPwdFeedback(null);
    setPwdSaving(true);
    try {
      const res = await fetch("/api/admin/super-admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          id,
          password: newPassword.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to change password");
        return;
      }
      setEditingId(null);
      setNewPassword("");
      setPwdFeedback("Password updated successfully.");
      router.refresh();
    } catch {
      setError("Network error while changing password");
    } finally {
      setPwdSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {pwdFeedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          {pwdFeedback}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-4 py-3">
          <h2 className="text-sm font-bold text-zinc-900">
            Super Admin Accounts ({owners.length})
          </h2>
          <p className="text-[11px] text-zinc-500">
            Full platform control — view or update Super Admin passwords
          </p>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {owners.map((o) => (
            <div key={o.id} className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-3 space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-zinc-900">{o.name}</p>
                <p className="font-mono text-xs text-zinc-500">@{o.username}</p>
              </div>
              {editingId === o.id ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    className="input min-w-0 flex-1 !py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={pwdSaving}
                    onClick={() => handleChangePassword(o.id)}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setNewPassword("");
                    }}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-600"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(o.id);
                    setNewPassword("");
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Change Password
                </button>
              )}
            </div>
          ))}
        </div>

        <table className="hidden w-full text-left text-xs md:table">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Username</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {owners.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-semibold text-zinc-900">{o.name}</td>
                <td className="px-4 py-3 font-mono text-zinc-700">@{o.username}</td>
                <td className="px-4 py-3 text-right">
                  {editingId === o.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password"
                        className="input !w-36 !py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={pwdSaving}
                        onClick={() => handleChangePassword(o.id)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setNewPassword("");
                        }}
                        className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(o.id);
                        setNewPassword("");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50"
                    >
                      <KeyRound className="h-3 w-3" />
                      Change Password
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <ShieldPlus className="h-4 w-4 text-emerald-600" />
          Create Admin Credentials
        </div>

        {createdCreds && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <p className="font-semibold">Admin Account Created</p>
            <p className="mt-1 font-mono">
              Username: <strong>{createdCreds.username}</strong>
              {createdCreds.password ? (
                <>
                  {" "}
                  • Password: <strong>{createdCreds.password}</strong>
                </>
              ) : null}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Harish"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Username *
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. harish"
              className="input"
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
          {loading ? "Creating..." : "Create Admin"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-4 py-3">
          <h2 className="text-sm font-bold text-zinc-900">
            Admin Accounts ({admins.length})
          </h2>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {admins.map((a) => (
            <div key={a.id} className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{a.name}</p>
                  <p className="font-mono text-xs text-zinc-500">@{a.username}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    a.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {a.isActive ? "Active" : "Disabled"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editingId === a.id ? (
                  <div className="flex w-full flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      className="input min-w-0 flex-1 !py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={pwdSaving}
                      onClick={() => handleChangePassword(a.id)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setNewPassword("");
                      }}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(a.id);
                      setNewPassword("");
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Change Password
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleStatus(a.id, !a.isActive)}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  {a.isActive ? "Disable" : "Enable"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <table className="hidden w-full text-left text-xs md:table">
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
                  <div className="inline-flex flex-wrap items-center justify-end gap-2">
                    {editingId === a.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password"
                          className="input !w-36 !py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={pwdSaving}
                          onClick={() => handleChangePassword(a.id)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setNewPassword("");
                          }}
                          className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(a.id);
                          setNewPassword("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50"
                      >
                        <KeyRound className="h-3 w-3" />
                        Change Password
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleStatus(a.id, !a.isActive)}
                      className="rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50"
                    >
                      {a.isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {admins.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                  No Admins created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
