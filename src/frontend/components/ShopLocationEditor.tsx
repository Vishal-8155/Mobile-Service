"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Save, Search } from "lucide-react";
import { LocationPickerModal } from "@/frontend/components/admin/LocationPickerModal";

export function ShopLocationEditor({
  endpoint,
  initialAddress,
  initialGoogleMapsUrl,
  initialLatitude,
  initialLongitude,
}: {
  endpoint: string;
  initialAddress: string | null;
  initialGoogleMapsUrl: string | null;
  initialLatitude: number | null;
  initialLongitude: number | null;
}) {
  const router = useRouter();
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
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError(
        "GPS capture requires HTTPS or localhost. Use 'Search Location' or paste a Google Maps link."
      );
      return;
    }
    if (!navigator.geolocation) {
      setError("Geolocation is not supported. Use 'Search Location' instead.");
      return;
    }
    setLocating(true);
    const onSuccess = (pos: GeolocationPosition) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      setLatitude(lat);
      setLongitude(lng);
      setGoogleMapsUrl(
        `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      );
      setLocating(false);
    };
    const onFinalError = (err: GeolocationPositionError) => {
      setLocating(false);
      if (err.code === 1) {
        setError(
          "Location permission blocked. Allow location access in browser settings or use 'Search Location'."
        );
      } else if (err.code === 2) {
        setError(
          "Device location is turned off or unavailable. Turn on GPS or use 'Search Location'."
        );
      } else {
        setError("GPS timed out. Use 'Search Location' or paste a Google Maps link.");
      }
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === 2 || err.code === 3) {
          navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 60000,
          });
        } else {
          onFinalError(err);
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim() || null,
          googleMapsUrl: googleMapsUrl.trim() || "",
          latitude,
          longitude,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update shop location");
        return;
      }
      setSavedMsg("Shop address & location saved.");
      router.refresh();
    } catch {
      setError("Network error while saving location");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-zinc-900">
            Shop Address &amp; Google Maps Location
          </h2>
          <p className="text-xs text-zinc-500">
            Used by delivery partners for pickup and drop-off directions
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={handleCaptureGps}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            <MapPin className="h-3 w-3" />
            {locating ? "Capturing GPS..." : "Capture Current GPS"}
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <Search className="h-3 w-3" />
            Search Location
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700">
            Shop Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Shop number, market, city, pincode"
            className="input"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700">
            Google Maps Location Link
          </label>
          <input
            type="url"
            value={googleMapsUrl}
            onChange={(e) => setGoogleMapsUrl(e.target.value)}
            placeholder="https://www.google.com/maps/dir/?api=1&destination=lat,lng"
            className="input"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {latitude !== null && longitude !== null ? (
          <span className="text-[11px] text-emerald-700">
            GPS Locked: {latitude}, {longitude}
          </span>
        ) : (
          <span className="text-[11px] text-zinc-400">
            Tip: Capture GPS, search on map, or paste your Google Maps link
          </span>
        )}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Location"}
        </button>
      </div>

      <LocationPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(loc) => {
          setLatitude(loc.lat);
          setLongitude(loc.lng);
          setGoogleMapsUrl(loc.mapsUrl);
          if (!address.trim()) {
            setAddress(loc.label);
          }
        }}
      />
    </form>
  );
}
