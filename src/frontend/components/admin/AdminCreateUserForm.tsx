"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Check,
  Copy,
  FileBadge,
  KeyRound,
  Lock,
  MapPin,
  Search,
  Upload,
  UserPlus,
} from "lucide-react";
import { buildGoogleMapsPinUrl } from "@/backend/lib/maps";
import {
  isValidAadhaar,
  isValidGstin,
  isValidHttpUrl,
  isValidIndianMobile,
  isValidPan,
  isValidPersonOrShopName,
  normalizeIndianMobile,
} from "@/backend/lib/validation";
import { uploadImageFile } from "@/frontend/lib/image-compress";
import { LocationPickerModal } from "@/frontend/components/admin/LocationPickerModal";

type PhotoField =
  | "qcFrontPhoto"
  | "innerPhoto"
  | "aadhaarPhoto"
  | "panPhoto"
  | "licensePhoto";

export function AdminCreateUserForm() {
  const router = useRouter();
  const [shopName, setShopName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [qcFrontPhoto, setQcFrontPhoto] = useState("");
  const [innerPhoto, setInnerPhoto] = useState("");
  const [aadhaarPhoto, setAadhaarPhoto] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [panPhoto, setPanPhoto] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [licensePhoto, setLicensePhoto] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [amount, setAmount] = useState("0");
  const [cashAdminPhone, setCashAdminPhone] = useState("");
  const [cashPin, setCashPin] = useState("");
  const [showResetCashPin, setShowResetCashPin] = useState(false);
  const [newCashPin, setNewCashPin] = useState("");
  const [resettingPin, setResettingPin] = useState(false);
  const [resetPinMsg, setResetPinMsg] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showCustomCreds, setShowCustomCreds] = useState(false);

  const [uploadingField, setUploadingField] = useState<PhotoField | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"all" | "id" | "pw" | null>(null);
  const [createdInfo, setCreatedInfo] = useState<{
    shopName: string;
    ownerName: string;
    username: string;
    password: string;
  } | null>(null);

  async function handlePhotoUpload(field: PhotoField, file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploadingField(field);
    try {
      const { url } = await uploadImageFile(file, "kyc");
      if (field === "qcFrontPhoto") setQcFrontPhoto(url);
      if (field === "innerPhoto") setInnerPhoto(url);
      if (field === "aadhaarPhoto") setAadhaarPhoto(url);
      if (field === "panPhoto") setPanPhoto(url);
      if (field === "licensePhoto") setLicensePhoto(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleCopy(text: string, which: "all" | "id" | "pw") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedInfo(null);

    if (!isValidPersonOrShopName(shopName)) {
      setError("Enter a valid shop name (at least 2 letters).");
      return;
    }
    if (!isValidPersonOrShopName(name)) {
      setError("Enter a valid shop owner name (at least 2 letters).");
      return;
    }
    const cleanPhone = normalizeIndianMobile(phone);
    if (!isValidIndianMobile(cleanPhone)) {
      setError("Enter a valid 10-digit owner mobile number (starting with 6–9).");
      return;
    }
    const cleanAdminPhone = normalizeIndianMobile(cashAdminPhone);
    if (!isValidIndianMobile(cleanAdminPhone)) {
      setError("Enter a valid 10-digit collecting admin mobile number (starting with 6–9).");
      return;
    }
    if (!aadhaarPhoto) {
      setError("Please upload the Aadhaar card photo.");
      return;
    }
    if (!isValidAadhaar(aadhaarNumber)) {
      setError("Enter a valid 12-digit Aadhaar number.");
      return;
    }
    if (!panPhoto) {
      setError("Please upload the PAN card photo.");
      return;
    }
    if (!isValidPan(panNumber)) {
      setError("Enter a valid 10-character PAN number (e.g. ABCDE1234F).");
      return;
    }
    if (!licensePhoto) {
      setError("Please upload the shop license photo.");
      return;
    }
    if (gstNumber.trim() && !isValidGstin(gstNumber)) {
      setError("Enter a valid 15-character GSTIN (e.g. 27AABCU9603R1ZM).");
      return;
    }
    if (googleMapsUrl.trim() && !isValidHttpUrl(googleMapsUrl)) {
      setError("Enter a valid Google Maps URL starting with https://.");
      return;
    }
    if (password.trim() && password.trim().length < 6) {
      setError("Custom password must be at least 6 characters.");
      return;
    }
    if (cashPin.trim().length < 4) {
      setError("Cash verification PIN must be at least 4 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          shopName: shopName.trim(),
          phone: cleanPhone,
          email: email.trim() || undefined,
          googleMapsUrl: googleMapsUrl.trim() || undefined,
          latitude: latitude ?? undefined,
          longitude: longitude ?? undefined,
          qcFrontPhoto: qcFrontPhoto || undefined,
          innerPhoto: innerPhoto || undefined,
          aadhaarPhoto,
          aadhaarNumber: aadhaarNumber.trim(),
          panPhoto,
          panNumber: panNumber.trim().toUpperCase(),
          licensePhoto,
          licenseNumber: licenseNumber.trim() || undefined,
          addressLine1: addressLine1.trim() || undefined,
          addressLine2: addressLine2.trim() || undefined,
          address:
            [addressLine1.trim(), addressLine2.trim()].filter(Boolean).join(", ") ||
            undefined,
          gstNumber: gstNumber.trim().toUpperCase() || undefined,
          amount: Number(amount) || 1999,
          cashAdminPhone: cleanAdminPhone,
          cashPin: cashPin.trim(),
          username: username.trim() || undefined,
          password: password.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to onboard shop owner");
        return;
      }

      setCreatedInfo({
        shopName: json.user.shopName,
        ownerName: json.user.name,
        username: json.generatedUsername || json.user.username,
        password: json.generatedPassword,
      });

      setShopName("");
      setName("");
      setPhone("");
      setEmail("");
      setGoogleMapsUrl("");
      setLatitude(null);
      setLongitude(null);
      setQcFrontPhoto("");
      setInnerPhoto("");
      setAadhaarPhoto("");
      setAadhaarNumber("");
      setPanPhoto("");
      setPanNumber("");
      setLicensePhoto("");
      setLicenseNumber("");
      setAddressLine1("");
      setAddressLine2("");
      setGstNumber("");
      setCashAdminPhone("");
      setCashPin("");
      setUsername("");
      setPassword("");
      setShowCustomCreds(false);
      router.refresh();
    } catch {
      setError("Network error while onboarding shop owner");
    } finally {
      setLoading(false);
    }
  }

  const shopPhotoSlots: { key: PhotoField; label: string; value: string }[] = [
    { key: "qcFrontPhoto", label: "Front photo", value: qcFrontPhoto },
    { key: "innerPhoto", label: "Inside shop photo", value: innerPhoto },
  ];

  return (
    <details className="rounded-2xl border border-zinc-200 bg-white p-5" open>
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-zinc-900">
        <span className="inline-flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-emerald-600" strokeWidth={1.75} />
          Onboard new shop owner
        </span>
        <span className="text-xs font-medium text-zinc-500">Toggle form</span>
      </summary>

      {createdInfo && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-700" strokeWidth={1.75} />
              <p className="font-semibold text-zinc-900">
                Special access issued for {createdInfo.shopName}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `TRADe Special Access — ${createdInfo.shopName}\nOwner: ${createdInfo.ownerName}\nUser ID: ${createdInfo.username}\nPassword: ${createdInfo.password}`,
                  "all"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50"
            >
              {copied === "all" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied === "all" ? "Copied pass" : "Copy access pass"}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2">
              <div>
                <p className="text-[11px] text-zinc-500">User ID</p>
                <p className="font-mono text-sm font-semibold text-zinc-900">
                  {createdInfo.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(createdInfo.username, "id")}
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                title="Copy User ID"
              >
                {copied === "id" ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2">
              <div>
                <p className="text-[11px] text-zinc-500">Password</p>
                <p className="font-mono text-sm font-semibold text-zinc-900">
                  {createdInfo.password}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(createdInfo.password, "pw")}
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                title="Copy password"
              >
                {copied === "pw" ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-6 border-t border-zinc-100 pt-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Step 1: Shop Name & Number */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-zinc-700">
            1. Shop details
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Shop name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Patel Telecom"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Shop owner name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Vishal Kumar"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Owner mobile number *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                minLength={10}
                maxLength={13}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9810001003"
                className="input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Shop Owner Gmail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@gmail.com"
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-700">
                  Real-Time Shop Location (Google Maps)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={locating}
                    onClick={() => {
                      setError(null);
                      if (
                        typeof window !== "undefined" &&
                        (!window.isSecureContext || !navigator.geolocation)
                      ) {
                        setLocationPickerOpen(true);
                        return;
                      }
                      setLocating(true);
                      const onSuccess = (pos: GeolocationPosition) => {
                        const lat = Number(pos.coords.latitude.toFixed(6));
                        const lng = Number(pos.coords.longitude.toFixed(6));
                        setLatitude(lat);
                        setLongitude(lng);
                        setGoogleMapsUrl(buildGoogleMapsPinUrl(lat, lng));
                        setLocating(false);
                        if (pos.coords.accuracy > 500) {
                          const km = Math.max(0.5, Math.round((pos.coords.accuracy / 1000) * 10) / 10);
                          setLocationNote(
                            `Approximate network location (±${km} km). Please verify or adjust the pin on the map.`
                          );
                          setLocationPickerOpen(true);
                        } else {
                          setLocationNote(null);
                        }
                      };
                      const onFallbackOpenMap = () => {
                        setLocating(false);
                        setLocationPickerOpen(true);
                      };

                      navigator.geolocation.getCurrentPosition(
                        onSuccess,
                        (err) => {
                          if (err.code === 2 || err.code === 3) {
                            navigator.geolocation.getCurrentPosition(
                              onSuccess,
                              onFallbackOpenMap,
                              {
                                enableHighAccuracy: false,
                                timeout: 8000,
                                maximumAge: 0,
                              }
                            );
                          } else {
                            onFallbackOpenMap();
                          }
                        },
                        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <MapPin className="h-3 w-3" />
                    {locating ? "Capturing GPS..." : "Capture Current GPS"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocationPickerOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Search className="h-3 w-3" />
                    Pick on Map
                  </button>
                </div>
              </div>
              <input
                type="url"
                value={googleMapsUrl}
                onChange={(e) => setGoogleMapsUrl(e.target.value)}
                placeholder="Paste Google Maps link or use Capture GPS / Search Location"
                className="input"
              />
              {latitude !== null && longitude !== null && (
                <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
                  <span className="text-emerald-700">
                    Location Locked: {latitude}, {longitude}
                  </span>
                  {googleMapsUrl && (
                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-emerald-700 underline"
                    >
                      Open Pin on Google Maps ↗
                    </a>
                  )}
                </div>
              )}
              {locationNote && (
                <p className="mt-1 text-[11px] font-medium text-amber-700">
                  {locationNote}
                </p>
              )}
              <LocationPickerModal
                open={locationPickerOpen}
                initialLat={latitude}
                initialLng={longitude}
                onClose={() => setLocationPickerOpen(false)}
                onSelect={(loc) => {
                  setLatitude(loc.lat);
                  setLongitude(loc.lng);
                  setGoogleMapsUrl(loc.mapsUrl);
                  setLocationNote(null);
                  if (!addressLine2.trim()) {
                    setAddressLine2(loc.label);
                  }
                }}
              />
            </div>

            <div className="sm:col-span-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Address Line 1
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="Shop no., building / floor, street"
                  className="input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Address Line 2
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Market, landmark, area, city, pincode"
                  className="input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Shop Photos (Front, Inside) */}
        <section className="space-y-3 border-t border-zinc-100 pt-5">
          <h3 className="text-xs font-semibold text-zinc-700">
            2. Shop photos
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {shopPhotoSlots.map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3 text-center transition-colors hover:border-emerald-500"
              >
                {item.value ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.value}
                    alt={item.label}
                    className="mb-2 h-24 w-full rounded-lg object-cover"
                  />
                ) : (
                  <Upload className="mb-1.5 h-4 w-4 text-zinc-500" strokeWidth={1.5} />
                )}
                <span className="text-xs font-medium text-zinc-700">
                  {uploadingField === item.key ? "Uploading..." : item.label}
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
        </section>

        {/* Step 3: ID Verification Upload (Aadhaar, PAN, License) */}
        <section className="space-y-4 border-t border-zinc-100 pt-5">
          <h3 className="text-xs font-semibold text-zinc-700">
            3. ID verification (All 3 documents required)
          </h3>

          {/* Aadhaar Card */}
          <div className="grid grid-cols-1 items-start gap-4 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-3 transition-colors hover:border-emerald-500">
              {aadhaarPhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={aadhaarPhoto}
                  alt="Uploaded Aadhaar card"
                  className="h-12 w-16 rounded-lg border border-zinc-200 object-cover"
                />
              ) : (
                <FileBadge className="h-5 w-5 shrink-0 text-zinc-500" strokeWidth={1.5} />
              )}
              <div className="text-left">
                <p className="text-xs font-semibold text-zinc-800">
                  {uploadingField === "aadhaarPhoto"
                    ? "Uploading Aadhaar..."
                    : aadhaarPhoto
                      ? "Replace Aadhaar card *"
                      : "Upload Aadhaar card *"}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Clear front/combined Aadhaar photo (Required)
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoUpload("aadhaarPhoto", e.target.files?.[0])}
              />
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Aadhaar card number *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={14}
                value={aadhaarNumber}
                onChange={(e) => setAadhaarNumber(e.target.value)}
                placeholder="12-digit Aadhaar number"
                className="input font-mono"
              />
            </div>
          </div>

          {/* PAN Card */}
          <div className="grid grid-cols-1 items-start gap-4 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-3 transition-colors hover:border-emerald-500">
              {panPhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={panPhoto}
                  alt="Uploaded PAN card"
                  className="h-12 w-16 rounded-lg border border-zinc-200 object-cover"
                />
              ) : (
                <FileBadge className="h-5 w-5 shrink-0 text-zinc-500" strokeWidth={1.5} />
              )}
              <div className="text-left">
                <p className="text-xs font-semibold text-zinc-800">
                  {uploadingField === "panPhoto"
                    ? "Uploading PAN..."
                    : panPhoto
                      ? "Replace PAN card *"
                      : "Upload PAN card *"}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Clear PAN card photo (Required)
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoUpload("panPhoto", e.target.files?.[0])}
              />
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                PAN card number *
              </label>
              <input
                type="text"
                required
                maxLength={10}
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                placeholder="ABCDE1234F"
                className="input font-mono uppercase"
              />
            </div>
          </div>

          {/* Shop License */}
          <div className="grid grid-cols-1 items-start gap-4 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-3 transition-colors hover:border-emerald-500">
              {licensePhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={licensePhoto}
                  alt="Uploaded shop license"
                  className="h-12 w-16 rounded-lg border border-zinc-200 object-cover"
                />
              ) : (
                <FileBadge className="h-5 w-5 shrink-0 text-zinc-500" strokeWidth={1.5} />
              )}
              <div className="text-left">
                <p className="text-xs font-semibold text-zinc-800">
                  {uploadingField === "licensePhoto"
                    ? "Uploading License..."
                    : licensePhoto
                      ? "Replace shop license *"
                      : "Upload shop license *"}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Gumasta / Trade / Shop license photo (Required)
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoUpload("licensePhoto", e.target.files?.[0])}
              />
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                License number (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                placeholder="Shop / Trade license number"
                className="input font-mono"
              />
            </div>
          </div>
        </section>

        {/* Step 4: Business & GST */}
        <section className="space-y-3 border-t border-zinc-100 pt-5">
          <h3 className="text-xs font-semibold text-zinc-700">
            4. Business &amp; GST
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                GST number (optional)
              </label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                placeholder="27AABCU9603R1ZM"
                className="input font-mono"
              />
            </div>
          </div>
        </section>

        {/* Step 5: Cash Payment & Admin PIN Verification */}
        <section className="space-y-3 border-t border-zinc-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-zinc-700">
              5. Cash payment verification
            </h3>
            <span className="text-[11px] text-zinc-500">
              Cash collection mode (SMS OTP coming soon)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Collecting admin mobile *
              </label>
              <input
                type="tel"
                required
                value={cashAdminPhone}
                onChange={(e) => setCashAdminPhone(e.target.value)}
                placeholder="Admin mobile number"
                className="input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Cash amount (₹)
              </label>
              <input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input tabular-nums"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-zinc-700">
                  Admin cash PIN / password *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowResetCashPin((v) => !v);
                    setResetPinMsg(null);
                  }}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  {showResetCashPin ? "Close reset" : "Forgot / Reset PIN?"}
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="password"
                  required
                  value={cashPin}
                  onChange={(e) => setCashPin(e.target.value)}
                  placeholder="Enter cash PIN or admin password"
                  className="input !pl-9"
                />
              </div>
            </div>
          </div>

          {showResetCashPin && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-zinc-900">
                  Set / Reset Your Admin Cash Verification PIN
                </p>
                <Link
                  href="/admin/super-admins"
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Reset Admin Login Password →
                </Link>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="password"
                  minLength={4}
                  maxLength={32}
                  value={newCashPin}
                  onChange={(e) => setNewCashPin(e.target.value)}
                  placeholder="Enter new Cash PIN (min 4 characters)"
                  className="input sm:max-w-xs"
                />
                <button
                  type="button"
                  disabled={resettingPin || newCashPin.trim().length < 4}
                  onClick={async () => {
                    setResetPinMsg(null);
                    setResettingPin(true);
                    try {
                      const res = await fetch("/api/admin/self/cash-pin", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ cashPin: newCashPin.trim() }),
                      });
                      const json = await res.json();
                      if (!res.ok) {
                        setResetPinMsg(json.error || "Failed to update Cash PIN");
                        return;
                      }
                      setCashPin(newCashPin.trim());
                      setNewCashPin("");
                      setResetPinMsg("New Cash PIN saved and filled in above.");
                    } catch {
                      setResetPinMsg("Network error while updating Cash PIN");
                    } finally {
                      setResettingPin(false);
                    }
                  }}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {resettingPin ? "Saving..." : "Save New Cash PIN"}
                </button>
              </div>
              {resetPinMsg && (
                <p className="text-[11px] font-medium text-emerald-800">{resetPinMsg}</p>
              )}
            </div>
          )}
        </section>

        <div className="border-t border-zinc-100 pt-4">
          <button
            type="button"
            onClick={() => setShowCustomCreds((v) => !v)}
            className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
          >
            {showCustomCreds
              ? "Hide custom ID / password fields"
              : "Customize special access ID / password (optional)"}
          </button>

          {showCustomCreds && (
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Custom User ID (blank = personalised around owner name)
                </label>
                <input
                  type="text"
                  pattern="^$|^[a-z0-9_]{3,30}$"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  placeholder="e.g. harpreet_singh"
                  className="input font-mono"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Custom password (blank = personalised around owner name)
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Auto-personalised if blank"
                  className="input"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || uploadingField !== null}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading
            ? "Issuing special access..."
            : "Verify cash & generate special access"}
        </button>
      </form>
    </details>
  );
}
