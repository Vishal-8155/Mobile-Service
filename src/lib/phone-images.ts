const SEED_PHONE_IMAGES: Record<string, string[]> = {
  "apple-iphone-15-pro-256gb-natural-titanium": [
    "/products/iphone-15-pro-1.jpg",
    "/products/iphone-15-pro-2.jpg",
  ],
  "samsung-galaxy-s24-ultra-512gb-gray": [
    "/products/galaxy-s24-ultra-1.jpg",
  ],
  "oneplus-12-256gb-flowy-emerald": [
    "/products/oneplus-12-3.jpg",
    "/products/oneplus-12-1.jpg",
    "/products/oneplus-12-2.jpg",
  ],
  "google-pixel-8-pro-128gb-obsidian": [
    "/products/pixel-8-pro-1.jpg",
    "/products/pixel-8-pro-2.jpg",
  ],
  "xiaomi-14-512gb-jade-green": [
    "/products/xiaomi-14-2.jpg",
    "/products/xiaomi-14-1.jpg",
  ],
  "vivo-x100-256gb-asteroid-black": [
    "/products/vivo-x100-1.jpg",
    "/products/vivo-x100-2.jpg",
  ],
  "oppo-reno-11-pro-256gb-pearl-white": [
    "/products/oppo-reno-11-1.jpg",
    "/products/oppo-reno-11-2.jpg",
  ],
  "realme-gt-6-256gb-fluid-silver": [
    "/products/realme-gt-6-1.jpg",
    "/products/realme-gt-6-2.jpg",
  ],
  "motorola-edge-50-pro-256gb-luxe-lavender": [
    "/products/motorola-edge-50-1.jpg",
    "/products/motorola-edge-50-2.jpg",
  ],
};

const DEFAULT_PHONE_IMAGE = "/products/redmi-12c-sample.jpg";

export function getSeedPhoneImages(slug: string): string[] {
  return SEED_PHONE_IMAGES[slug] ?? [DEFAULT_PHONE_IMAGE];
}

/**
 * Resolves a stored product image URL, replacing legacy seeded picsum scenery
 * URLs with local smartphone photos so pre-seeded databases also show real phones.
 */
export function resolveProductImageUrl(
  url: string | null | undefined,
  slug?: string,
  index = 0
): string {
  if (!url) {
    return slug ? getSeedPhoneImages(slug)[0] : DEFAULT_PHONE_IMAGE;
  }

  if (url.includes("picsum.photos")) {
    const match = url.match(/\/seed\/(.+?)-(\d+)\//);
    const matchedSlug = match?.[1] || slug;
    const matchedIdx = match?.[2] ? Math.max(0, Number(match[2]) - 1) : index;
    if (matchedSlug && SEED_PHONE_IMAGES[matchedSlug]) {
      const imgs = SEED_PHONE_IMAGES[matchedSlug];
      return imgs[matchedIdx % imgs.length];
    }
    return DEFAULT_PHONE_IMAGE;
  }

  return url;
}
