"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocateFixed, Loader2, MapPin, Search, X } from "lucide-react";
import { buildGoogleMapsPinUrl } from "@/backend/lib/maps";

const LeafletMapCanvas = dynamic(
  () =>
    import("@/frontend/components/admin/LeafletMapCanvas").then(
      (m) => m.LeafletMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 sm:h-72">
        Loading interactive map...
      </div>
    ),
  }
);

interface GeocodeResult {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export function LocationPickerModal({
  open,
  onClose,
  onSelect,
  initialLat,
  initialLng,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (loc: {
    lat: number;
    lng: number;
    mapsUrl: string;
    label: string;
  }) => void;
  initialLat?: number | null;
  initialLng?: number | null;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [lat, setLat] = useState<number>(initialLat ?? 28.6139);
  const [lng, setLng] = useState<number>(initialLng ?? 77.209);
  const [addressLabel, setAddressLabel] = useState<string>(
    "Drag map, search area, or tap Use Current Location"
  );
  const [locating, setLocating] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [infoNote, setInfoNote] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reverseGeocode = useCallback(async (nextLat: number, nextLng: number) => {
    setReversing(true);
    try {
      const res = await fetch(`/api/geocode?lat=${nextLat}&lng=${nextLng}`);
      if (res.ok) {
        const json = await res.json();
        if (json.label) {
          setAddressLabel(json.label);
        }
      }
    } catch {
      // keep coordinate fallback
    } finally {
      setReversing(false);
    }
  }, []);

  const handleUseCurrentLocation = useCallback(async () => {
    setInfoNote(null);
    setLocating(true);

    const fallbackToIp = async (reason?: string) => {
      try {
        const res = await fetch("/api/geocode?mode=ip");
        if (res.ok) {
          const d = await res.json();
          setLat(d.lat);
          setLng(d.lng);
          setAddressLabel(d.label);
          if (reason) {
            setInfoNote(reason);
          }
        }
      } finally {
        setLocating(false);
      }
    };

    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.geolocation
    ) {
      await fallbackToIp(
        "Centered using approximate network location. Drag the map pin to your exact shop."
      );
      return;
    }

    const onSuccess = async (pos: GeolocationPosition) => {
      const nextLat = Number(pos.coords.latitude.toFixed(6));
      const nextLng = Number(pos.coords.longitude.toFixed(6));
      setLat(nextLat);
      setLng(nextLng);
      await reverseGeocode(nextLat, nextLng);
      if (pos.coords.accuracy > 500) {
        const km = Math.max(0.5, Math.round((pos.coords.accuracy / 1000) * 10) / 10);
        setInfoNote(
          `Approximate network location (±${km} km). Search your shop or drag the pin to your exact location.`
        );
      }
      setLocating(false);
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === 2 || err.code === 3) {
          navigator.geolocation.getCurrentPosition(
            onSuccess,
            () =>
              fallbackToIp(
                "Exact GPS unavailable; centered near your area. Drag map pin to adjust."
              ),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
          );
        } else {
          fallbackToIp(
            "Browser GPS permission declined; centered near your area. Drag map or search above."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, [reverseGeocode]);

  // Live Zomato-style autocomplete as user types
  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchDone(false);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}&lat=${lat}&lng=${lng}`
        );
        if (res.ok) {
          const json = await res.json();
          setResults(json.results || []);
        } else {
          setResults([]);
        }
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
        setSearchDone(true);
      }
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, open]);

  // Auto-center when modal opens
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      if (typeof initialLat === "number" && typeof initialLng === "number") {
        setLat(initialLat);
        setLng(initialLng);
        reverseGeocode(initialLat, initialLng);
      } else {
        handleUseCurrentLocation();
      }
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  function handleConfirm() {
    onSelect({
      lat,
      lng,
      mapsUrl: buildGoogleMapsPinUrl(lat, lng),
      label: addressLabel,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl border border-zinc-200 bg-white p-4 shadow-2xl space-y-3 sm:rounded-2xl sm:p-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-zinc-900">
              Select Shop Location
            </h3>
            <p className="text-xs text-zinc-500">
              Search area/street, use current location, or move the map pin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map picker"
            className="rounded-full bg-zinc-100 p-1.5 text-zinc-500 hover:bg-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Search Input + Dropdown */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setSearchDone(false);
              if (val.trim().length < 2) setResults([]);
            }}
            placeholder="Search for area, building, street, market..."
            className="input !pl-9 !pr-9"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-emerald-600" />
          )}

          {results.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-[500] mt-1 max-h-52 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setLat(r.lat);
                    setLng(r.lng);
                    setAddressLabel(r.label);
                    setResults([]);
                    setSearchDone(false);
                    setQuery("");
                    setInfoNote(null);
                  }}
                  className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-xs hover:bg-emerald-50"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="line-clamp-2 font-medium text-zinc-800">
                    {r.label}
                  </span>
                </button>
              ))}
            </div>
          )}

          {!searching && searchDone && query.trim().length >= 2 && results.length === 0 && (
            <div className="absolute left-0 right-0 top-full z-[500] mt-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-600 shadow-lg">
              No exact match found for &ldquo;{query.trim()}&rdquo;. Try adding the city/area name or drag the map pin.
            </div>
          )}
        </div>

        {/* Interactive Zomato-style Map + Floating Current Location Button */}
        <div className="relative">
          <LeafletMapCanvas
            lat={lat}
            lng={lng}
            onCenterChange={(nextLat, nextLng) => {
              setLat(nextLat);
              setLng(nextLng);
              setInfoNote(null);
              reverseGeocode(nextLat, nextLng);
            }}
          />
          <button
            type="button"
            disabled={locating}
            onClick={handleUseCurrentLocation}
            className="absolute bottom-3 left-1/2 z-[450] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-md hover:bg-emerald-50 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            {locating ? "Locating..." : "Use current location"}
          </button>
        </div>

        {infoNote && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
            {infoNote}
          </p>
        )}

        {/* Selected Address Summary + Confirm CTA */}
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-zinc-900">
                {reversing ? "Fetching address..." : addressLabel}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                Lat: {lat}, Lng: {lng}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="mt-3 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
}
