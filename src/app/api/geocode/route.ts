import { NextResponse } from "next/server";
import { requireActiveUserApi } from "@/backend/lib/auth";

export async function GET(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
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
