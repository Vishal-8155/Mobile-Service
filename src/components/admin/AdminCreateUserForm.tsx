"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Upload, UserPlus } from "lucide-react";
import { compressImageFile } from "@/lib/image-compress";

export function AdminCreateUserForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [idProof, setIdProof] = useState("");
  const [qcFrontPhoto, setQcFrontPhoto] = useState("");
  const [innerPhoto, setInnerPhoto] = useState("");
  const [shopPhoto, setShopPhoto] = useState("");
  const [password, setPassword] = useState("");
  const [amount, setAmount] = useState("1999");
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdInfo, setCreatedInfo] = useState<{
    username: string;
    generatedPassword?: string;
  } | null>(null);

  async function handlePhotoUpload(
    field: "qcFrontPhoto" | "innerPhoto" | "shopPhoto",
    file: File | undefined
  ) {
    if (!file) return;
    setError(null);
    setUploadingField(field);
    try {
      const compressed = await compressImageFile(file);
      const fd = new FormData();
      fd.append("file", compressed);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      if (field === "qcFrontPhoto") setQcFrontPhoto(json.url);
      if (field === "innerPhoto") setInnerPhoto(json.url);
      if (field === "shopPhoto") setShopPhoto(json.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          shopName,
          username: username.trim() || undefined,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          gstNumber: gstNumber.trim() || undefined,
          idProof: idProof.trim() || undefined,
          qcFrontPhoto: qcFrontPhoto || undefined,
          innerPhoto: innerPhoto || undefined,
          shopPhoto: shopPhoto || undefined,
          password: password.trim() || undefined,
          amount: Number(amount) || 1999,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create user");
        return;
      }
      setCreatedInfo({
        username: json.user.username,
        generatedPassword: json.generatedPassword,
      });
      setName("");
      setShopName("");
      setUsername("");
      setPhone("");
      setAddress("");
      setGstNumber("");
      setIdProof("");
      setQcFrontPhoto("");
      setInnerPhoto("");
      setShopPhoto("");
      setPassword("");
      router.refresh();
    } catch {
      setError("Network error while creating user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <details className="rounded-2xl border border-zinc-200 bg-white p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-zinc-900">
        <span className="inline-flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-emerald-600" />
          Add New Shop Owner (KYC + Subscription)
        </span>
        <span className="text-xs font-medium text-emerald-700">Click to expand</span>
      </summary>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {createdInfo && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <p className="font-semibold">
              Shop owner created! User ID:{" "}
              <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-zinc-900">
                {createdInfo.username}
              </code>
            </p>
            {createdInfo.generatedPassword && (
              <p className="mt-1">
                One-time password:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-zinc-900">
                  {createdInfo.generatedPassword}
                </code>
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Shop Owner Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vishal Kumar"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Shop Name *
            </label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Patel Telecom"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Phone (optional)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
              className="input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Location (Shop Address)
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Full shop address, city, pincode"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              GST Number
            </label>
            <input
              type="text"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
              placeholder="27AABCU9603R1ZM"
              className="input font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Owner Aadhar / PAN Card
            </label>
            <input
              type="text"
              value={idProof}
              onChange={(e) => setIdProof(e.target.value.toUpperCase())}
              placeholder="Aadhar or PAN number"
              className="input font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              User ID (blank = auto like vishal6854)
            </label>
            <input
              type="text"
              pattern="^$|^[a-z0-9_]{3,30}$"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder="Auto-generated if blank"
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
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Subscription Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              { key: "qcFrontPhoto", label: "QC - Front Photo", value: qcFrontPhoto },
              { key: "innerPhoto", label: "Inner Photo", value: innerPhoto },
              { key: "shopPhoto", label: "Shop Photo", value: shopPhoto },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3 text-center hover:border-emerald-500"
            >
              {item.value ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={item.value}
                  alt={item.label}
                  className="mb-2 h-20 w-full rounded-lg object-cover"
                />
              ) : (
                <Upload className="mb-1.5 h-5 w-5 text-emerald-600" />
              )}
              <span className="text-xs font-semibold text-zinc-700">
                {uploadingField === item.key ? "Compressing & Uploading..." : item.label}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoUpload(item.key, e.target.files?.[0])}
              />
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || uploadingField !== null}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Shop Owner & Activate 30 Days"}
        </button>
      </form>
    </details>
  );
}
