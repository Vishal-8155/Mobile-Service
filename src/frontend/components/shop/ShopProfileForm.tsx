"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Phone, Save, Search, Store } from "lucide-react";
import { buildGoogleMapsPinUrl } from "@/backend/lib/maps";
import { LocationPickerModal } from "@/frontend/components/admin/LocationPickerModal";

export function ShopProfileForm({
  initialShopName,
  initialPhone,
  initialAddress,
  initialGoogleMapsUrl,
  initialLatitude,
  initialLongitude,
}: {
  initialShopName: string;
  initialPhone: string | null;
  initialAddress: string | null;
  initialGoogleMapsUrl: string | null;
  initialLatitude: number | null;
  initialLongitude: number | null;
}) {
  const router = useRouter();
  const [shopName, setShopName] = useState(initialShopName);
  const [phone, setPhone] = useState(initialPhone || "");
  const [address, setAddress] = useState(initialAddress || "");
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialGoogleMapsUrl || "");
  const [latitude, setLatitude] = useState<number | null>(initialLatitude);
  const [longitude, setLongitude] = useState<number | null>(initialLongitude);
  const [locating, setLocating] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  function handleCaptureGps() {
    setError(null);
    setSavedMsg(null);
    if (
      typeof window !== "undefined" &&
      (!window.isSecureContext || !navigator.geolocation)
    ) {
      setPickerOpen(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setGoogleMapsUrl(buildGoogleMapsPinUrl(lat, lng));
        setLocating(false);
        if (pos.coords.accuracy > 500) {
          setPickerOpen(true);
        }
      },
      () => {
        setLocating(false);
        setPickerOpen(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/shop/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName,
          phone,
          address,
          googleMapsUrl,
          latitude,
          longitude,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save Company Shop profile");
        return;
      }
      setSavedMsg(
        "Company Shop pickup details saved. Delivery Partners will now see this address, phone, and map pin."
      );
      router.refresh();
    } catch {
      setError("Network error while saving Company Shop profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {savedMsg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-700">
            <Store className="h-3.5 w-3.5 text-zinc-400" />
            Company Shop Name *
          </label>
          <input
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="TRADe Company Store"
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-700">
            <Phone className="h-3.5 w-3.5 text-zinc-400" />
            Pickup Contact Phone (10 digits)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit Indian mobile number"
            className="input"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-zinc-700">
          Company Shop Pickup Address
        </label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Shop number, building, landmark, city, pincode..."
          className="input"
        />
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-zinc-900">
              Google Maps Pickup Pin
            </p>
            <p className="text-[11px] text-zinc-500">
              Delivery Partners use this location to navigate to your Company Shop.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              {locating ? "Locating..." : "Current Location"}
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Search className="h-3.5 w-3.5" />
              Pick on Map
            </button>
          </div>
        </div>

        <input
          type="url"
          value={googleMapsUrl}
          onChange={(e) => setGoogleMapsUrl(e.target.value)}
          placeholder="https://maps.google.com/?q=..."
          className="input mt-3 bg-white"
        />

        {latitude != null && longitude != null && (
          <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
            Coordinates: {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saving ? "Saving..." : "Save Company Shop Profile"}
      </button>

      <LocationPickerModal
        open={pickerOpen}
        initialLat={latitude}
        initialLng={longitude}
        onClose={() => setPickerOpen(false)}
        onSelect={(loc) => {
          setLatitude(loc.lat);
          setLongitude(loc.lng);
          setGoogleMapsUrl(loc.mapsUrl);
          if (loc.label && !address.trim()) {
            setAddress(loc.label);
          }
          setPickerOpen(false);
        }}
      />
    </form>
  );
}
