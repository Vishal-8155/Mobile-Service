"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveProductImageUrl } from "@/lib/phone-images";

export function ImageCarousel({
  images,
  title,
  slug,
}: {
  images: { id: string; url: string }[];
  title: string;
  slug?: string;
}) {
  const [index, setIndex] = useState(0);
  const safeImages =
    images.length > 0
      ? images.map((img, i) => ({
          ...img,
          url: resolveProductImageUrl(img.url, slug, i),
        }))
      : [{ id: "fallback", url: resolveProductImageUrl(null, slug) }];
  const current = safeImages[index] ?? safeImages[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.url}
          alt={title}
          className="h-full w-full object-cover"
        />

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setIndex((i) => (i - 1 + safeImages.length) % safeImages.length)
              }
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-zinc-800 shadow hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % safeImages.length)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-zinc-800 shadow hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                i === index
                  ? "border-emerald-600"
                  : "border-zinc-200 opacity-75 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={`${title} ${i + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
