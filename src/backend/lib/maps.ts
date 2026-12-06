export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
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

  const raw = input.googleMapsUrl?.trim();
  if (raw) {
    if (raw.includes("/maps/dir/")) {
      return raw;
    }

    const qCoordMatch = raw.match(
      /[?&](?:q|query|destination)=([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)/i
    );
    if (qCoordMatch) {
      return `https://www.google.com/maps/dir/?api=1&destination=${qCoordMatch[1]},${qCoordMatch[2]}`;
    }

    const atCoordMatch = raw.match(/@([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)/);
    if (atCoordMatch) {
      return `https://www.google.com/maps/dir/?api=1&destination=${atCoordMatch[1]},${atCoordMatch[2]}`;
    }
  }

  const addr = input.address?.trim();
  if (addr) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  }

  return raw || null;
}
