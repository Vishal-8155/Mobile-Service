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

  // 2. Reverse geocode coordinates -> human-readable address (only when no search query `q`)
  if (!q && latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }
    const googleApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (googleApiKey) {
      try {
        const gRes = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(
            googleApiKey
          )}`,
          { cache: "no-store" }
        );
        if (gRes.ok) {
          const gData = (await gRes.json()) as {
            status?: string;
            results?: { formatted_address?: string }[];
          };
          const addr = gData.results?.[0]?.formatted_address;
          if (addr) {
            return NextResponse.json({
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              label: addr,
            });
          }
        }
      } catch {
        // fall through to Nominatim
      }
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

    const googleApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (googleApiKey) {
      try {
        const placesBody: Record<string, unknown> = {
          textQuery: q,
          regionCode: "IN",
          maxResultCount: 8,
        };
        if (hasBias) {
          placesBody.locationBias = {
            circle: {
              center: { latitude: biasLat, longitude: biasLng },
              radius: 50000.0,
            },
          };
        }

        const pRes = await fetch(
          "https://places.googleapis.com/v1/places:searchText",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": googleApiKey,
              "X-Goog-FieldMask":
                "places.id,places.displayName,places.formattedAddress,places.location",
            },
            body: JSON.stringify(placesBody),
            cache: "no-store",
          }
        );

        if (pRes.ok) {
          const pData = (await pRes.json()) as {
            places?: {
              id?: string;
              displayName?: { text?: string };
              formattedAddress?: string;
              location?: { latitude?: number; longitude?: number };
            }[];
          };
          const googleResults = (pData.places ?? [])
            .filter(
              (p) =>
                typeof p.location?.latitude === "number" &&
                typeof p.location?.longitude === "number"
            )
            .map((p, idx) => {
              const name = p.displayName?.text?.trim();
              const addr = p.formattedAddress?.trim();
              const label =
                name && addr && !addr.toLowerCase().startsWith(name.toLowerCase())
                  ? `${name}, ${addr}`
                  : addr || name || q;
              return {
                id: `g-${p.id ?? idx}`,
                label,
                lat: Number(p.location!.latitude!.toFixed(6)),
                lng: Number(p.location!.longitude!.toFixed(6)),
              };
            });

          if (googleResults.length > 0) {
            return NextResponse.json({ results: googleResults });
          }
        }
      } catch {
        // fall through to OSM Nominatim + Photon
      }
    }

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
