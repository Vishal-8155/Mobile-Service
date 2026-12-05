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

  // 1. IP-based approximate current location fallback (useful on HTTP LAN or desktop)
  if (mode === "ip") {
    try {
      const ipRes = await fetch("https://ipapi.co/json/", {
        headers: { "User-Agent": "TRADe-MobileMarketplace/1.0" },
        cache: "no-store",
      });
      if (ipRes.ok) {
        const d = (await ipRes.json()) as {
          latitude?: number;
          longitude?: number;
          city?: string;
          region?: string;
          country_name?: string;
        };
        if (typeof d.latitude === "number" && typeof d.longitude === "number") {
          return NextResponse.json({
            lat: Number(d.latitude.toFixed(6)),
            lng: Number(d.longitude.toFixed(6)),
            label: [d.city, d.region, d.country_name].filter(Boolean).join(", ") || "Approximate Current Area",
            approximate: true,
          });
        }
      }
    } catch {
      // fall through to default India center
    }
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
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "TRADe-MobileMarketplace/1.0 (admin-location-picker)",
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Location search temporarily unavailable" },
        { status: 502 }
      );
    }

    const raw = (await res.json()) as {
      place_id: number;
      display_name: string;
      lat: string;
      lon: string;
    }[];

    const results = raw.map((item) => ({
      id: String(item.place_id),
      label: item.display_name,
      lat: Number(Number(item.lat).toFixed(6)),
      lng: Number(Number(item.lon).toFixed(6)),
    }));

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Failed to search location" },
      { status: 500 }
    );
  }
}
