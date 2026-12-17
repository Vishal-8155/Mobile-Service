"use client";

import { useState, type ComponentProps } from "react";
import { ImageOff } from "lucide-react";

type Props = Omit<ComponentProps<"img">, "src"> & { src: string; compact?: boolean };

export function ListingPhoto({ src, alt, compact, onError, ...props }: Props) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return (
      <span role="img" aria-label="Photo unavailable" className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#eef2ee] text-xs text-[#50675e]">
        {compact ? <ImageOff size={17} aria-hidden /> : (
          <>
            <svg viewBox="0 0 112 90" className="h-[38%] max-h-28" fill="none" aria-hidden>
              <ellipse cx="56" cy="81" rx="37" ry="4" fill="#dce6df" />
              <g transform="rotate(13 56 45)" stroke="#709182" strokeWidth="1.6">
                <rect x="35" y="7" width="43" height="75" rx="8" fill="#cedfd6" />
                <rect x="32" y="7" width="43" height="75" rx="8" fill="#fafffc" />
                <path d="M48 13h11M47 76h13" strokeLinecap="round" />
              </g>
              <ImageOff x="43" y="32" size={22} strokeWidth={1.5} />
            </svg>
            Photo unavailable
          </>
        )}
      </span>
    );
  }
  // Listing media can be served from private application endpoints.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt={alt} src={src} onError={(event) => { setFailed(src); onError?.(event); }} />;
}
