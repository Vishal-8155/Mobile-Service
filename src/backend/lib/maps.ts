export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

const ALLOWED_MAPS_HOSTS = new Set([
  "google.com",
  "www.google.com",
  "maps.google.com",
  "maps.app.goo.gl",
  "goo.gl",
]);

export function sanitizeGoogleMapsUrl(rawUrl: string | null | undefined): string | null {
  const raw = rawUrl?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_MAPS_HOSTS.has(host) && !host.endsWith(".google.com")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildGoogleMapsDirectionsUrl(input: {
  googleMapsUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
}): string | null {
  if (
    typeof input.latitude === "number" &&
    typeof input.longitude === "number" &&
    Number.isFinite(input.latitude) &&
    Number.isFinite(input.longitude)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${input.latitude},${input.longitude}`;
  }

  const safeRaw = sanitizeGoogleMapsUrl(input.googleMapsUrl);
  if (safeRaw) {
    if (safeRaw.includes("/maps/dir/")) {
      return safeRaw;
    }

    const qCoordMatch = safeRaw.match(
      /[?&](?:q|query|destination)=([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)/i
    );
    if (qCoordMatch) {
      return `https://www.google.com/maps/dir/?api=1&destination=${qCoordMatch[1]},${qCoordMatch[2]}`;
    }

    const atCoordMatch = safeRaw.match(/@([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)/);
    if (atCoordMatch) {
      return `https://www.google.com/maps/dir/?api=1&destination=${atCoordMatch[1]},${atCoordMatch[2]}`;
    }
  }

  const addr = input.address?.trim();
  if (addr) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  }

  return safeRaw;
}
