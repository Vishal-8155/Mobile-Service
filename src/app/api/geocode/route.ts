import { NextResponse } from "next/server";
import { requireActiveUserApi } from "@/backend/lib/auth";

export async function GET(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode");
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const q = searchParams.get("q")?.trim() || "";

  // 1. Default approximate center fallback (avoids leaking server IP to third parties)
  if (mode === "ip") {
    return NextResponse.json({
      lat: 28.6139,
      lng: 77.209,
      label: "New Delhi, India (Drag map to your shop)",
      approximate: true,
    });
  }

  // 2. Reverse geocode coordinates -> human-readable address
  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "TRADe-MobileMarketplace/1.0 (admin-location-picker)",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { display_name?: string };
        return NextResponse.json({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          label: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
      }
    } catch {
      // fallback to coordinate label
    }
    return NextResponse.json({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    });
  }

  // 3. Autocomplete search query -> matching places
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const biasLat = latParam !== null ? Number(latParam) : null;
    const biasLng = lngParam !== null ? Number(lngParam) : null;
    const hasBias =
      biasLat !== null &&
      biasLng !== null &&
      Number.isFinite(biasLat) &&
      Number.isFinite(biasLng);

    const photonUrl = new URL("https://photon.komoot.io/api/");
    photonUrl.searchParams.set("q", q);
    photonUrl.searchParams.set("limit", "6");
    if (hasBias) {
      photonUrl.searchParams.set("lat", String(biasLat));
      photonUrl.searchParams.set("lon", String(biasLng));
    }

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&countrycodes=in&q=${encodeURIComponent(
      q
    )}`;

    const [photonRes, nominatimRes] = await Promise.allSettled([
      fetch(photonUrl.toString(), {
        headers: {
          "User-Agent": "TRADe-MobileMarketplace/1.0 (admin-location-picker)",
          Accept: "application/json",
        },
        cache: "no-store",
      }),
      fetch(nominatimUrl, {
        headers: {
          "User-Agent": "TRADe-MobileMarketplace/1.0 (admin-location-picker)",
          Accept: "application/json",
        },
        cache: "no-store",
      }),
    ]);

    const combined: { id: string; label: string; lat: number; lng: number }[] = [];

    if (nominatimRes.status === "fulfilled" && nominatimRes.value.ok) {
      const raw = (await nominatimRes.value.json()) as {
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
      }[];
      for (const item of raw) {
        combined.push({
          id: `nom-${item.place_id}`,
          label: item.display_name,
          lat: Number(Number(item.lat).toFixed(6)),
          lng: Number(Number(item.lon).toFixed(6)),
        });
      }
    }

    if (photonRes.status === "fulfilled" && photonRes.value.ok) {
      const raw = (await photonRes.value.json()) as {
        features?: {
          geometry?: { coordinates?: [number, number] };
          properties?: {
            osm_id?: number;
            name?: string;
            street?: string;
            locality?: string;
            district?: string;
            city?: string;
            state?: string;
            postcode?: string;
            country?: string;
          };
        }[];
      };
      for (const feat of raw.features ?? []) {
        const coords = feat.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const p = feat.properties ?? {};
        const label = [
          p.name,
          p.street,
          p.locality || p.district,
          p.city,
          p.state,
          p.postcode,
          p.country,
        ]
          .filter(Boolean)
          .join(", ");
        if (!label) continue;
        const pLat = Number(coords[1].toFixed(6));
        const pLng = Number(coords[0].toFixed(6));
        const duplicate = combined.some(
          (c) => Math.abs(c.lat - pLat) < 0.0005 && Math.abs(c.lng - pLng) < 0.0005
        );
        if (!duplicate) {
          combined.push({
            id: `pho-${p.osm_id ?? combined.length}-${pLat}`,
            label,
            lat: pLat,
            lng: pLng,
          });
        }
      }
    }

    return NextResponse.json({ results: combined.slice(0, 8) });
  } catch {
    return NextResponse.json(
      { error: "Failed to search location" },
      { status: 500 }
    );
  }
}
