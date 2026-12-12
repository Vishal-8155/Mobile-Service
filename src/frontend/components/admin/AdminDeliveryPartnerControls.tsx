"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Pencil,
  Power,
  ShieldAlert,
  X,
} from "lucide-react";
import { CameraSelfieCapture } from "@/frontend/components/admin/CameraSelfieCapture";
import {
  BLOOD_GROUPS,
  isValidIndianMobile,
  isValidPersonOrShopName,
  normalizeIndianMobile,
} from "@/backend/lib/validation";

export type AdminRiderDetail = {
  id: string;
  name: string;
  username: string | null;
  phone: string | null;
  altPhone: string | null;
  email: string | null;
  address: string | null;
  bloodGroup: string | null;
  livePhoto: string | null;
  isActive: boolean;
};

export function AdminDeliveryPartnerControls({
  partner,
}: {
  partner: AdminRiderDetail;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [showResetBox, setShowResetBox] = useState(false);

  const [name, setName] = useState(partner.name);
  const [phone, setPhone] = useState(partner.phone || "");
  const [altPhone, setAltPhone] = useState(partner.altPhone || "");
  const [email, setEmail] = useState(partner.email || "");
  const [address, setAddress] = useState(partner.address || "");
  const [bloodGroup, setBloodGroup] = useState(partner.bloodGroup || "");
  const [livePhoto, setLivePhoto] = useState(partner.livePhoto || "");

  const [customPassword, setCustomPassword] = useState("");
  const [issuedCredentials, setIssuedCredentials] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!isValidPersonOrShopName(name)) {
      setError("Enter a valid rider name (at least 2 letters).");
      return;
    }
    const cleanPhone = normalizeIndianMobile(phone);
    if (!isValidIndianMobile(cleanPhone)) {
      setError("Enter a valid 10-digit primary mobile number (starting with 6–9).");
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

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/delivery-partners/${partner.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: cleanPhone,
          altPhone: cleanAlt || null,
          email: email.trim() || null,
          address: address.trim() || null,
          bloodGroup: bloodGroup.trim() || null,
          livePhoto: livePhoto.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update rider profile");
        return;
      }
      setMessage("Rider details updated.");
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error while updating rider details.");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleActive() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const nextActive = !partner.isActive;
      const res = await fetch(`/api/admin/delivery-partners/${partner.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to change rider status");
        return;
      }
      setMessage(
        nextActive
          ? "Rider account activated."
          : "Rider account deactivated and active sessions revoked."
      );
      router.refresh();
    } catch {
      setError("Network error while updating status.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setIssuedCredentials(null);
    try {
      const res = await fetch(
        `/api/admin/delivery-partners/${partner.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(customPassword.trim() ? { password: customPassword.trim() } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset password");
        return;
      }
      setIssuedCredentials({
        username: data.username,
        password: data.password,
      });
      setCustomPassword("");
      setShowResetBox(false);
      setMessage("Password reset successfully. Previous sessions invalidated.");
      router.refresh();
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopyCredentials() {
    if (!issuedCredentials) return;
    navigator.clipboard
      .writeText(
        `Rider User ID: ${issuedCredentials.username}\nTemporary Password: ${issuedCredentials.password}`
      )
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setEditing((v) => !v);
            setShowResetBox(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          {editing ? (
            <>
              <X className="h-3.5 w-3.5" />
              Close Editor
            </>
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5" />
              Edit Rider Details
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowResetBox((v) => !v);
            setEditing(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Reset Credentials
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleToggleActive}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-50 ${
            partner.isActive
              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          {partner.isActive ? "Deactivate Rider" : "Activate Rider"}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {message}
        </div>
      )}

      {issuedCredentials && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-emerald-900">
                New Rider Credentials (shown once — copy and share securely)
              </p>
              <p className="mt-1 font-mono text-emerald-950">
                User ID: <strong>@{issuedCredentials.username}</strong> •
                Password: <strong>{issuedCredentials.password}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {showResetBox && (
        <form
          onSubmit={handleResetPassword}
          className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3"
        >
          <div>
            <h3 className="text-xs font-bold text-zinc-900">
              Reset Rider Login Password
            </h3>
            <p className="text-[11px] text-zinc-500">
              Leave blank to auto-generate a strong temporary password.
              Existing rider sessions will be logged out immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customPassword}
              onChange={(e) => setCustomPassword(e.target.value)}
              minLength={6}
              placeholder="Custom password (min 6 chars) or leave blank"
              className="input !max-w-xs"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Password Reset
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-zinc-900">
            Edit Rider Profile & KYC Details
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Full Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Primary Mobile *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                minLength={10}
                maxLength={13}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Alternate Phone
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                City / Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, City, Pincode"
                className="input"
              />
            </div>
          </div>

          <CameraSelfieCapture
            value={livePhoto}
            onChange={setLivePhoto}
            title="Update Rider Photo (Optional)"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
