"use client";

import { useState } from "react";
import { ExternalLink, Loader2, MapPin, Search, X } from "lucide-react";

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
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (loc: { lat: number; lng: number; mapsUrl: string; label: string }) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [selected, setSelected] = useState<GeocodeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSearch() {
    const q = query.trim();
    if (q.length < 2) {
      setError("Enter at least 2 characters to search (shop area, market, city).");
      return;
    }
    setError(null);
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Location search failed");
        return;
      }
      const list: GeocodeResult[] = json.results || [];
      setResults(list);
      if (list.length === 0) {
        setError("No matching locations found. Try adding city or pincode.");
      } else {
        setSelected(list[0]);
      }
    } catch {
      setError("Network error while searching location");
    } finally {
      setSearching(false);
    }
  }

  function handleSave() {
    if (!selected) return;
    onSelect({
      lat: selected.lat,
      lng: selected.lng,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`,
      label: selected.label,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-zinc-900">
              Search Shop Location on Map
            </h3>
            <p className="text-xs text-zinc-500">
              Search market, street, or city and select the pin to save Directions link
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

        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="e.g. Gaffar Market Karol Bagh Delhi"
            className="input flex-1"
          />
          <button
            type="button"
            disabled={searching}
            onClick={handleSearch}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            Search
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {results.length > 0 && (
          <div className="max-h-44 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-200">
            {results.map((r) => {
              const active = selected?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelected(r)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-xs transition ${
                    active ? "bg-emerald-50 text-emerald-950" : "hover:bg-zinc-50"
                  }`}
                >
                  <MapPin
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      active ? "text-emerald-600" : "text-zinc-400"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">{r.label}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {r.lat}, {r.lng}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {selected && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
              <iframe
                title="Selected Shop Location Preview"
                src={`https://maps.google.com/maps?q=${selected.lat},${selected.lng}&z=16&output=embed`}
                className="h-52 w-full border-0"
                loading="lazy"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  query || `${selected.lat},${selected.lng}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 underline hover:text-zinc-900"
              >
                <ExternalLink className="h-3 w-3" />
                Open in Google Maps
              </a>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Save Selected Location
              </button>
            </div>
          </div>
        )}

        {!selected && (
          <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-xs text-zinc-500">
            <span>Or open Google Maps in a new tab to copy a link manually</span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                query || "India"
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
            >
              <ExternalLink className="h-3 w-3" />
              Open Google Maps
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
