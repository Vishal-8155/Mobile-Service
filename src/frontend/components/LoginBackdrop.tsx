import type { ReactNode } from "react";

type LoginPortal = "user" | "admin" | "delivery";

const PORTAL_STYLE: Record<
  LoginPortal,
  {
    canvasClass: string;
    vignetteRgb: string;
    cardClass: string;
    topGlowClass: string;
    bottomGlowClass: string;
    accentStroke: string;
    secondaryStroke: string;
  }
> = {
  user: {
    canvasClass: "bg-[#FAF8F4]",
    vignetteRgb: "250,248,244",
    cardClass:
      "border-emerald-950/10 bg-white/95 shadow-[0_24px_60px_-15px_rgba(10,46,35,0.14)]",
    topGlowClass: "bg-emerald-500/10",
    bottomGlowClass: "bg-[#0A2E23]/10",
    accentStroke: "#059669",
    secondaryStroke: "#0A2E23",
  },
  admin: {
    canvasClass: "bg-[#F4F7F5]",
    vignetteRgb: "244,247,245",
    cardClass:
      "border-[#0A2E23]/15 bg-white/95 shadow-[0_24px_60px_-15px_rgba(10,46,35,0.18)]",
    topGlowClass: "bg-[#0A2E23]/12",
    bottomGlowClass: "bg-emerald-600/10",
    accentStroke: "#0A2E23",
    secondaryStroke: "#059669",
  },
  delivery: {
    canvasClass: "bg-[#FAF8F4]",
    vignetteRgb: "250,248,244",
    cardClass:
      "border-emerald-950/10 bg-white/95 shadow-[0_24px_60px_-15px_rgba(10,46,35,0.14)]",
    topGlowClass: "bg-emerald-500/12",
    bottomGlowClass: "bg-teal-600/10",
    accentStroke: "#059669",
    secondaryStroke: "#0D9488",
  },
};

function PortalCornerVector({
  portal,
  accentStroke,
  secondaryStroke,
}: {
  portal: LoginPortal;
  accentStroke: string;
  secondaryStroke: string;
}) {
  return (
    <>
      {/* Top-left smartphone & verification wave geometry */}
      <svg
        viewBox="0 0 280 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute left-1 top-1 h-32 w-32 opacity-50 transition-opacity sm:left-3 sm:top-3 sm:h-60 sm:w-60 sm:opacity-70 lg:left-8 lg:top-8 lg:h-72 lg:w-72"
      >
        {/* Subtle concentric signal arcs */}
        <path
          d="M 168 58 A 88 88 0 0 1 224 140"
          stroke={accentStroke}
          strokeOpacity="0.28"
          strokeWidth="1.25"
          strokeDasharray="4 5"
        />
        <path
          d="M 158 78 A 64 64 0 0 1 198 136"
          stroke={accentStroke}
          strokeOpacity="0.4"
          strokeWidth="1.25"
        />
        {/* Clean smartphone outline */}
        <rect
          x="52"
          y="42"
          width="88"
          height="164"
          rx="16"
          fill="white"
          fillOpacity="0.32"
          stroke={secondaryStroke}
          strokeOpacity="0.32"
          strokeWidth="1.4"
        />
        <rect
          x="61"
          y="55"
          width="70"
          height="136"
          rx="10"
          stroke={accentStroke}
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        {/* Top notch & verified node */}
        <line
          x1="84"
          y1="49"
          x2="108"
          y2="49"
          stroke={secondaryStroke}
          strokeOpacity="0.35"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="96" cy="118" r="14" stroke={accentStroke} strokeOpacity="0.42" strokeWidth="1.25" />
        <path
          d="M90 118 L94.5 122.5 L103 113.5"
          stroke={accentStroke}
          strokeOpacity="0.6"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Isometric accent plane */}
        <path
          d="M 30 160 L 82 190 L 82 232 L 30 202 Z"
          fill={accentStroke}
          fillOpacity="0.06"
          stroke={accentStroke}
          strokeOpacity="0.24"
          strokeWidth="1.1"
        />
      </svg>

      {/* Bottom-right portal-tuned geometric framing */}
      <svg
        viewBox="0 0 300 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-1 right-1 h-36 w-36 opacity-50 transition-opacity sm:bottom-3 sm:right-3 sm:h-64 sm:w-64 sm:opacity-75 lg:bottom-8 lg:right-8 lg:h-80 lg:w-80"
      >
        {/* Layered architectural trade cards */}
        <path
          d="M 96 172 L 188 122 L 266 164 L 174 214 Z"
          fill="white"
          fillOpacity="0.35"
          stroke={secondaryStroke}
          strokeOpacity="0.28"
          strokeWidth="1.25"
        />
        <path
          d="M 118 202 L 194 160 L 256 194 L 180 236 Z"
          fill={accentStroke}
          fillOpacity="0.08"
          stroke={accentStroke}
          strokeOpacity="0.34"
          strokeWidth="1.25"
        />

        {portal === "delivery" ? (
          <>
            {/* Route arc with pickup & dropoff nodes */}
            <path
              d="M 78 238 C 108 168, 174 176, 224 98"
              stroke={accentStroke}
              strokeOpacity="0.48"
              strokeWidth="1.5"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            <circle cx="78" cy="238" r="5" fill={secondaryStroke} fillOpacity="0.45" />
            <circle cx="224" cy="98" r="6" fill="white" stroke={accentStroke} strokeOpacity="0.7" strokeWidth="1.75" />
          </>
        ) : portal === "admin" ? (
          <>
            {/* Shield & control matrix lines */}
            <path
              d="M 204 82 L 236 96 V 126 C 236 148 220 164 204 172 C 188 164 172 148 172 126 V 96 Z"
              fill="white"
              fillOpacity="0.3"
              stroke={accentStroke}
              strokeOpacity="0.38"
              strokeWidth="1.35"
            />
            <circle cx="204" cy="124" r="7" stroke={secondaryStroke} strokeOpacity="0.5" strokeWidth="1.35" />
          </>
        ) : (
          <>
            {/* Marketplace exchange ring & orbiting nodes */}
            <circle
              cx="206"
              cy="118"
              r="34"
              stroke={accentStroke}
              strokeOpacity="0.28"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <circle cx="176" cy="102" r="4.5" fill={accentStroke} fillOpacity="0.45" />
            <circle cx="236" cy="134" r="4.5" fill={secondaryStroke} fillOpacity="0.4" />
          </>
        )}
      </svg>
    </>
  );
}

/**
 * Responsive hybrid emerald-and-ivory backdrop shared across /login,
 * /admin/login, and /delivery/login. Combines an orientation-aware <picture>
 * Nano Banana ambient wash with crisp edge-anchored inline SVG vector art.
 */
export function LoginBackdrop({
  portal,
  children,
}: {
  portal: LoginPortal;
  children: ReactNode;
}) {
  const style = PORTAL_STYLE[portal];

  return (
    <div
      className={`relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-clip px-4 py-6 text-zinc-900 sm:py-12 ${style.canvasClass}`}
    >
      {/* Background artwork, safe-zone scrim & edge-anchored vector layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none overflow-hidden"
      >
        {/* Orientation- and aspect-aware Nano Banana ambient wash (loads only 1 asset per viewport) */}
        <picture className="absolute inset-0 block h-full w-full">
          <source
            media="(orientation: landscape)"
            srcSet="/brand/login-hybrid-wide.webp"
            type="image/webp"
          />
          <source
            media="(orientation: portrait) and (min-width: 640px)"
            srcSet="/brand/login-hybrid-tablet.webp"
            type="image/webp"
          />
          <img
            src="/brand/login-hybrid-mobile.webp"
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-center opacity-95"
          />
        </picture>

        {/* Portal-matched radial safe-zone scrim so center card stays calm & legible */}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 58% 62% at 50% 50%, rgba(${style.vignetteRgb},0.84) 0%, rgba(${style.vignetteRgb},0.28) 66%, transparent 100%)`,
          }}
        />

        {/* Subtle dot-grid texture fading toward center and outer edges */}
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.15]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id={`trade-login-grid-${portal}`}
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.5" cy="1.5" r="1.1" fill={style.accentStroke} fillOpacity="0.45" />
            </pattern>
            <radialGradient id={`trade-login-fade-${portal}`} cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="white" stopOpacity="0.12" />
              <stop offset="65%" stopColor="white" stopOpacity="0.85" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id={`trade-login-mask-${portal}`}>
              <rect width="100%" height="100%" fill={`url(#trade-login-fade-${portal})`} />
            </mask>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill={`url(#trade-login-grid-${portal})`}
            mask={`url(#trade-login-mask-${portal})`}
          />
        </svg>

        {/* Crisp vector smartphone & portal geometry anchored to corners */}
        <PortalCornerVector
          portal={portal}
          accentStroke={style.accentStroke}
          secondaryStroke={style.secondaryStroke}
        />

        {/* Ambient radial emerald/forest glows */}
        <div
          className={`absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl sm:h-96 sm:w-96 ${style.topGlowClass}`}
        />
        <div
          className={`absolute -bottom-28 -left-24 h-72 w-72 rounded-full blur-3xl sm:h-96 sm:w-96 ${style.bottomGlowClass}`}
        />
      </div>

      {/* Elevated frosted card */}
      <div
        className={`relative z-10 w-full max-w-md rounded-3xl border p-6 backdrop-blur-md sm:p-8 ${style.cardClass}`}
      >
        {children}
      </div>
    </div>
  );
}
