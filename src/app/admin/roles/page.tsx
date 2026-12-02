"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Shield } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/store/StoreProvider";

interface RoleItem {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  _count: { employees: number };
}

interface PermItem {
  key: string;
  label: string;
  group: string;
  description: string;
}

export default function AdminRolesPage() {
  const { showToast } = useStore();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [catalog, setCatalog] = useState<PermItem[]>([]);
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null);
  const [perms, setPerms] = useState<string[]>([]);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/roles", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setRoles(d.roles ?? []);
      setCatalog(d.permissionCatalog ?? []);
      if (!selectedRole && d.roles?.[0]) {
        setSelectedRole(d.roles[0]);
        setPerms(d.roles[0].permissions ?? []);
      }
    }
  }, [selectedRole]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleSaveRole = async () => {
    if (!selectedRole) return;
    const res = await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selectedRole.id, permissions: perms }),
    });
    if (res.ok) {
      showToast(`Saved permissions for ${selectedRole.displayName}`);
      load();
    } else {
      showToast("Failed to update role", "error");
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: newRoleName,
        description: newRoleDesc,
        permissions: ["view_dashboard"],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not create role", "error");
      return;
    }
    showToast(`Created role ${d.role.displayName}`);
    setNewRoleName("");
    setNewRoleDesc("");
    setSelectedRole(d.role);
    setPerms(d.role.permissions);
    load();
  };

  return (
    <AdminShell
      title="Role Builder & Permissions"
      subtitle="Customize role templates or build new roles enforced on all backend endpoints"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 px-2 pb-1">
              Roles
            </h2>
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRole(r);
                  setPerms(r.permissions);
                }}
                className={`w-full text-left rounded-xl px-3 py-2.5 text-xs transition-colors ${
                  selectedRole?.id === r.id
                    ? "bg-zinc-950 text-white"
                    : "hover:bg-zinc-50 text-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{r.displayName}</span>
                  <span className="opacity-70">{r._count.employees} staff</span>
                </div>
                <div className="text-[11px] opacity-70 mt-0.5 line-clamp-1">{r.description}</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateRole} className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3">
            <div className="text-xs font-bold text-zinc-950 flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-emerald-600" /> Create Custom Role
            </div>
            <input
              required
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="Role Name (e.g. QC Technician)"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
            />
            <input
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              placeholder="Short description"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full rounded-xl bg-zinc-950 py-2 text-xs font-bold text-white">
              Create Role
            </button>
          </form>
        </div>

        <div className="lg:col-span-8">
          {selectedRole ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 text-base font-bold text-zinc-950">
                    <Shield className="h-4 w-4 text-emerald-600" />
                    <span>{selectedRole.displayName}</span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">{selectedRole.description}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveRole}
                  className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600"
                >
                  Save Role Permissions
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {catalog.map((item) => {
                  const checked = perms.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-xs cursor-pointer ${
                        checked ? "border-emerald-200 bg-emerald-50/40" : "border-zinc-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPerms((prev) =>
                            e.target.checked
                              ? [...prev, item.key]
                              : prev.filter((p) => p !== item.key)
                          )
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <div className="font-bold text-zinc-950">{item.label}</div>
                        <div className="text-[11px] text-zinc-500">{item.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </AdminShell>
  );
}
