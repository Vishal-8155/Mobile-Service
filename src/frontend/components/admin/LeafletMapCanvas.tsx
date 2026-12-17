"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";

export function LeafletMapCanvas({
  lat,
  lng,
  onCenterChange,
}: {
  lat: number;
  lng: number;
  onCenterChange: (nextLat: number, nextLng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const suppressMoveRef = useRef(false);
  const onCenterChangeRef = useRef(onCenterChange);

  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    map.on("moveend", () => {
      if (suppressMoveRef.current) {
        suppressMoveRef.current = false;
        return;
      }
      const c = map.getCenter();
      onCenterChangeRef.current(
        Number(c.lat.toFixed(6)),
        Number(c.lng.toFixed(6))
      );
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      map.setView(e.latlng, Math.max(map.getZoom(), 16), { animate: true });
    });

    mapRef.current = map;
    const invalidateTimer = setTimeout(() => {
      if (mapRef.current && (map as unknown as { _loaded?: boolean })._loaded) {
        try {
          map.invalidateSize();
        } catch {
          // Ignore if map was already torn down
        }
      }
    }, 120);

    return () => {
      clearTimeout(invalidateTimer);
      mapRef.current = null;
      try {
        map.stop();
        map.off();
        map.remove();
      } catch {
        // Ignore Leaflet teardown race during fast modal close
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !(map as unknown as { _mapPane?: unknown })._mapPane) return;
    const c = map.getCenter();
    const movedFar =
      Math.abs(c.lat - lat) > 0.00015 || Math.abs(c.lng - lng) > 0.00015;
    if (movedFar) {
      suppressMoveRef.current = true;
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: false });
    }
  }, [lat, lng]);

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 sm:h-72">
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Zomato-style centered pin + tooltip */}
      <div className="pointer-events-none absolute inset-0 z-[400] flex flex-col items-center justify-center pb-8">
        <div className="mb-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold text-white shadow-md">
          Move map to adjust shop pin
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-emerald-600/25">
          <MapPin className="h-5 w-5 fill-white text-emerald-600" />
        </div>
        <div className="mt-0.5 h-2 w-2 rounded-full bg-black/30 blur-[1px]" />
      </div>
    </div>
  );
}
