"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck, KeyRound, UserCheck, UserX, Sliders } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ALL_PERMISSION_ITEMS } from "@/lib/permissions";
import { useStore } from "@/components/store/StoreProvider";

interface OwnerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

interface EmployeeRow {
  id: string;
  employeeCode: string;
  department: string | null;
  designation: string | null;
  isActive: boolean;
  extraPermissions: string[];
  revokedPermissions: string[];
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isActive: boolean;
  };
  role: {
    id: string;
    name: string;
    displayName: string;
    permissions: string[];
  };
}

interface RoleRow {
  id: string;
  name: string;
  displayName: string;
  permissions: string[];
}

export default function AdminEmployeesPage() {
  const { showToast } = useStore();
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");

  const [permModalEmp, setPermModalEmp] = useState<EmployeeRow | null>(null);
  const [extraPerms, setExtraPerms] = useState<string[]>([]);
  const [revokedPerms, setRevokedPerms] = useState<string[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/employees", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setOwners(d.owners ?? []);
      setEmployees(d.employees ?? []);
      setRoles(d.roles ?? []);
      if (!roleId && d.roles?.[0]) setRoleId(d.roles[0].id);
    }
  }, [roleId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, password, roleId, department, designation }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Failed to add employee", "error");
      return;
    }
    showToast(`Added ${d.employee.user.name} (${d.employee.employeeCode})`);
    setAddOpen(false);
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    load();
  };

  const toggleActive = async (emp: EmployeeRow) => {
    const res = await fetch("/api/admin/employees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: emp.id, isActive: !emp.isActive }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast(emp.isActive ? "Employee deactivated" : "Employee activated");
      load();
    } else {
      showToast(d.error || "Action blocked", "error");
    }
  };

  const handleResetPassword = async (emp: EmployeeRow) => {
    const newPassword = window.prompt(
      `Enter new password (min 8 chars) for ${emp.user.name}. Active sessions will be logged out:`
    );
    if (!newPassword) return;
    const res = await fetch("/api/admin/employees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: emp.id, action: "RESET_PASSWORD", newPassword }),
    });
    const d = await res.json();
    if (res.ok) showToast("Password reset & sessions revoked");
    else showToast(d.error || "Failed", "error");
  };

  const handleRoleChange = async (empId: string, newRoleId: string) => {
    const res = await fetch("/api/admin/employees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: empId, roleId: newRoleId }),
    });
    const d = await res.json();
    if (res.ok) {
      showToast("Employee role updated");
      load();
    } else {
      showToast(d.error || "Role update blocked", "error");
    }
  };

  const openPermEditor = (emp: EmployeeRow) => {
    setPermModalEmp(emp);
    setExtraPerms(emp.extraPermissions ?? []);
    setRevokedPerms(emp.revokedPermissions ?? []);
  };

  const saveEmployeePerms = async () => {
    if (!permModalEmp) return;
    const res = await fetch("/api/admin/employees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: permModalEmp.id,
        extraPermissions: extraPerms,
        revokedPermissions: revokedPerms,
      }),
    });
    if (res.ok) {
      showToast("Individual permissions updated");
      setPermModalEmp(null);
      load();
    }
  };

  return (
    <AdminShell
      title="Team & Employees"
      subtitle="Manage the two unrestricted Business Owners and 10–20 shop employees"
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600"
        >
          <Plus className="h-3.5 w-3.5" /> Add Employee
        </button>
      }
    >
      {/* Owners Section */}
      <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>Business Owners ({owners.length} / 2 Unrestricted Accounts)</span>
          </div>
          {owners.length < 2 && (
            <a href="/admin/setup-owner" className="text-xs font-bold text-emerald-800 underline">
              Register Second Owner →
            </a>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {owners.map((o) => (
            <div key={o.id} className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs">
              <div className="font-bold text-zinc-950">{o.name}</div>
              <div className="text-zinc-500">{o.email} • {o.phone || "No phone"}</div>
              <div className="mt-1 text-[10px] font-bold uppercase text-emerald-700">
                Full Unrestricted Owner Privileges
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Employees Table */}
      <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-zinc-400">
                    No employees added yet. Click &ldquo;Add Employee&rdquo; to invite staff.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-zinc-950">{emp.user.name}</div>
                      <div className="text-[11px] text-zinc-500">
                        {emp.user.email} • {emp.user.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600">{emp.employeeCode}</td>
                    <td className="px-4 py-3">
                      <select
                        value={emp.role.id}
                        onChange={(e) => handleRoleChange(emp.id, e.target.value)}
                        className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>{r.displayName}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          emp.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {emp.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPermEditor(emp)}
                          title="Individual Permissions"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 font-semibold hover:bg-zinc-50"
                        >
                          <Sliders className="h-3 w-3" /> Perms
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetPassword(emp)}
                          title="Reset Password & Revoke Sessions"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 font-semibold hover:bg-zinc-50"
                        >
                          <KeyRound className="h-3 w-3" /> Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(emp)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                            emp.isActive
                              ? "border-red-200 text-red-700 hover:bg-red-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {emp.isActive ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                          {emp.isActive ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form onSubmit={handleAddEmployee} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-base font-bold text-zinc-950">Create Employee Account</h2>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Work Email" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <input required pattern="[6-9][0-9]{9}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Mobile Number" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Password (min 8 chars)" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            <select required value={roleId} onChange={(e) => setRoleId(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.displayName}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Department" className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Designation" className="rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white">Create Employee</button>
            </div>
          </form>
        </div>
      )}

      {/* Individual Permission Overrides Modal */}
      {permModalEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <h2 className="text-base font-bold text-zinc-950">
              Individual Permissions: {permModalEmp.user.name} ({permModalEmp.role.displayName})
            </h2>
            <p className="text-xs text-zinc-500 mt-1 mb-4">
              Override permissions beyond or beneath the employee&apos;s base role. Enforced on every backend API.
            </p>
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
              {ALL_PERMISSION_ITEMS.map((item) => {
                const inRole = permModalEmp.role.permissions.includes(item.key);
                const isExtra = extraPerms.includes(item.key);
                const isRevoked = revokedPerms.includes(item.key);
                const effective = (inRole || isExtra) && !isRevoked;

                return (
                  <label key={item.key} className="flex items-center justify-between py-2.5 text-xs cursor-pointer">
                    <div>
                      <div className="font-semibold text-zinc-900">{item.label}</div>
                      <div className="text-[11px] text-zinc-500">{item.description}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={effective}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        if (checked) {
                          setRevokedPerms((p) => p.filter((x) => x !== item.key));
                          if (!inRole) setExtraPerms((p) => [...p, item.key]);
                        } else {
                          setExtraPerms((p) => p.filter((x) => x !== item.key));
                          if (inRole) setRevokedPerms((p) => [...p, item.key]);
                        }
                      }}
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-100 mt-3">
              <button type="button" onClick={() => setPermModalEmp(null)} className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="button" onClick={saveEmployeePerms} className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white">Save Permissions</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
