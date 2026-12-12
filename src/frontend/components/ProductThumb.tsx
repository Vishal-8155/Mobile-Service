"use client";

import { useState } from "react";
import { Smartphone } from "lucide-react";

export function ProductThumb({
  src,
  alt,
  className = "h-12 w-12 rounded-xl",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-label={alt}
        className={`flex shrink-0 items-center justify-center border border-zinc-200 bg-zinc-100 text-zinc-400 ${className}`}
      >
        <Smartphone className="h-5 w-5" />
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`shrink-0 border border-zinc-100 bg-zinc-50 object-cover ${className}`}
    />
  );
}
