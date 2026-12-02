import fs from "node:fs";
import path from "node:path";

interface PhoneRenderSpec {
  filename: string;
  brand: string;
  model: string;
  frameColor: string;
  backColor: string;
  accentColor: string;
  screenGradStart: string;
  screenGradEnd: string;
  cameraLayout: "triple-square" | "vertical-quad" | "circular" | "bar" | "pill";
}

const SPECS: PhoneRenderSpec[] = [
  {
    filename: "iphone-15-pro.svg",
    brand: "Apple",
    model: "iPhone 15 Pro",
    frameColor: "#78756E",
    backColor: "#3B3A37",
    accentColor: "#D6D3CD",
    screenGradStart: "#18181B",
    screenGradEnd: "#0F766E",
    cameraLayout: "triple-square",
  },
  {
    filename: "iphone-13.svg",
    brand: "Apple",
    model: "iPhone 13",
    frameColor: "#1E293B",
    backColor: "#0F172A",
    accentColor: "#38BDF8",
    screenGradStart: "#0F172A",
    screenGradEnd: "#1D4ED8",
    cameraLayout: "triple-square",
  },
  {
    filename: "galaxy-s24-ultra.svg",
    brand: "Samsung",
    model: "Galaxy S24 Ultra",
    frameColor: "#8C877D",
    backColor: "#27272A",
    accentColor: "#E4E4E7",
    screenGradStart: "#18181B",
    screenGradEnd: "#4338CA",
    cameraLayout: "vertical-quad",
  },
  {
    filename: "galaxy-a54.svg",
    brand: "Samsung",
    model: "Galaxy A54 5G",
    frameColor: "#065F46",
    backColor: "#10B981",
    accentColor: "#A7F3D0",
    screenGradStart: "#064E3B",
    screenGradEnd: "#059669",
    cameraLayout: "vertical-quad",
  },
  {
    filename: "oneplus-12.svg",
    brand: "OnePlus",
    model: "OnePlus 12",
    frameColor: "#14532D",
    backColor: "#064E3B",
    accentColor: "#34D399",
    screenGradStart: "#022C22",
    screenGradEnd: "#0D9488",
    cameraLayout: "circular",
  },
  {
    filename: "oneplus-nord-ce3.svg",
    brand: "OnePlus",
    model: "OnePlus Nord CE 3",
    frameColor: "#334155",
    backColor: "#1E293B",
    accentColor: "#38BDF8",
    screenGradStart: "#0F172A",
    screenGradEnd: "#0284C7",
    cameraLayout: "pill",
  },
  {
    filename: "pixel-8-pro.svg",
    brand: "Google Pixel",
    model: "Pixel 8 Pro",
    frameColor: "#3F3F46",
    backColor: "#1E3A5F",
    accentColor: "#93C5FD",
    screenGradStart: "#172554",
    screenGradEnd: "#2563EB",
    cameraLayout: "bar",
  },
  {
    filename: "pixel-7a.svg",
    brand: "Google Pixel",
    model: "Pixel 7a",
    frameColor: "#52525B",
    backColor: "#27272A",
    accentColor: "#E4E4E7",
    screenGradStart: "#18181B",
    screenGradEnd: "#3F3F46",
    cameraLayout: "bar",
  },
  {
    filename: "xiaomi-14.svg",
    brand: "Xiaomi",
    model: "Xiaomi 14",
    frameColor: "#18181B",
    backColor: "#09090B",
    accentColor: "#D4D4D8",
    screenGradStart: "#09090B",
    screenGradEnd: "#3F3F46",
    cameraLayout: "triple-square",
  },
  {
    filename: "redmi-note-13.svg",
    brand: "Redmi",
    model: "Redmi Note 13 Pro",
    frameColor: "#4C1D95",
    backColor: "#3B0764",
    accentColor: "#C4B5FD",
    screenGradStart: "#2E1065",
    screenGradEnd: "#6D28D9",
    cameraLayout: "triple-square",
  },
  {
    filename: "redmi-12.svg",
    brand: "Redmi",
    model: "Redmi 12 5G",
    frameColor: "#0F766E",
    backColor: "#115E59",
    accentColor: "#5EEAD4",
    screenGradStart: "#134E4A",
    screenGradEnd: "#0F766E",
    cameraLayout: "pill",
  },
  {
    filename: "vivo-x100.svg",
    brand: "Vivo",
    model: "Vivo X100 5G",
    frameColor: "#1E3A8A",
    backColor: "#172554",
    accentColor: "#60A5FA",
    screenGradStart: "#0F172A",
    screenGradEnd: "#1D4ED8",
    cameraLayout: "circular",
  },
  {
    filename: "oppo-reno-11.svg",
    brand: "Oppo",
    model: "Oppo Reno 11",
    frameColor: "#047857",
    backColor: "#065F46",
    accentColor: "#6EE7B7",
    screenGradStart: "#064E3B",
    screenGradEnd: "#10B981",
    cameraLayout: "pill",
  },
  {
    filename: "realme-gt-6.svg",
    brand: "Realme",
    model: "Realme GT 6T",
    frameColor: "#3F3F46",
    backColor: "#52525B",
    accentColor: "#F4F4F5",
    screenGradStart: "#18181B",
    screenGradEnd: "#059669",
    cameraLayout: "pill",
  },
  {
    filename: "motorola-edge-50.svg",
    brand: "Motorola",
    model: "Motorola Edge 50 Pro",
    frameColor: "#312E81",
    backColor: "#1E1B4B",
    accentColor: "#A5B4FC",
    screenGradStart: "#1E1B4B",
    screenGradEnd: "#4F46E5",
    cameraLayout: "triple-square",
  },
  {
    filename: "budget-moto-g.svg",
    brand: "Motorola",
    model: "Moto G34 5G",
    frameColor: "#0E7490",
    backColor: "#164E63",
    accentColor: "#67E8F9",
    screenGradStart: "#083344",
    screenGradEnd: "#0284C7",
    cameraLayout: "pill",
  },
];

function renderCameraIsland(layout: PhoneRenderSpec["cameraLayout"], frameColor: string): string {
  if (layout === "triple-square") {
    return `
      <rect x="296" y="136" width="84" height="84" rx="20" fill="${frameColor}" fill-opacity="0.65" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
      <circle cx="320" cy="160" r="14" fill="#09090B" stroke="#52525B" stroke-width="2"/>
      <circle cx="320" cy="160" r="6" fill="#1E293B"/>
      <circle cx="356" cy="178" r="14" fill="#09090B" stroke="#52525B" stroke-width="2"/>
      <circle cx="356" cy="178" r="6" fill="#1E293B"/>
      <circle cx="320" cy="196" r="14" fill="#09090B" stroke="#52525B" stroke-width="2"/>
      <circle cx="320" cy="196" r="6" fill="#1E293B"/>
      <circle cx="356" cy="152" r="5" fill="#FEF3C7"/>
    `;
  }
  if (layout === "vertical-quad") {
    return `
      <circle cx="322" cy="158" r="13" fill="#09090B" stroke="#71717A" stroke-width="2"/>
      <circle cx="322" cy="192" r="13" fill="#09090B" stroke="#71717A" stroke-width="2"/>
      <circle cx="322" cy="226" r="13" fill="#09090B" stroke="#71717A" stroke-width="2"/>
      <circle cx="354" cy="175" r="8" fill="#09090B" stroke="#71717A" stroke-width="1.5"/>
      <circle cx="354" cy="208" r="4" fill="#FEF3C7"/>
    `;
  }
  if (layout === "circular") {
    return `
      <circle cx="374" cy="186" r="44" fill="#09090B" stroke="#71717A" stroke-width="2.5"/>
      <circle cx="356" cy="170" r="12" fill="#18181B" stroke="#52525B" stroke-width="1.5"/>
      <circle cx="392" cy="170" r="12" fill="#18181B" stroke="#52525B" stroke-width="1.5"/>
      <circle cx="356" cy="202" r="12" fill="#18181B" stroke="#52525B" stroke-width="1.5"/>
      <circle cx="392" cy="202" r="6" fill="#FEF3C7"/>
    `;
  }
  if (layout === "bar") {
    return `
      <rect x="284" y="156" width="182" height="44" rx="14" fill="#18181B" stroke="#71717A" stroke-width="1.5"/>
      <circle cx="318" cy="178" r="12" fill="#09090B" stroke="#52525B" stroke-width="2"/>
      <circle cx="352" cy="178" r="12" fill="#09090B" stroke="#52525B" stroke-width="2"/>
      <circle cx="384" cy="178" r="9" fill="#09090B" stroke="#52525B" stroke-width="1.5"/>
    `;
  }
  return `
    <rect x="298" y="138" width="46" height="96" rx="22" fill="#09090B" fill-opacity="0.7" stroke="#ffffff" stroke-opacity="0.2" stroke-width="1.5"/>
    <circle cx="321" cy="164" r="14" fill="#09090B" stroke="#52525B" stroke-width="2"/>
    <circle cx="321" cy="206" r="14" fill="#09090B" stroke="#52525B" stroke-width="2"/>
  `;
}

function generateSvg(spec: PhoneRenderSpec, view: "front-back" | "angle"): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="600" y2="600" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FAFAFA"/>
      <stop offset="100%" stop-color="#F1F5F9"/>
    </linearGradient>
    <linearGradient id="scr" x1="150" y1="90" x2="340" y2="500" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${spec.screenGradStart}"/>
      <stop offset="100%" stop-color="${spec.screenGradEnd}"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22"/>
      <stop offset="60%" stop-color="#FFFFFF" stop-opacity="0.02"/>
    </linearGradient>
    <filter id="shadow" x="80" y="60" width="440" height="490" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#0F172A" flood-opacity="0.14"/>
    </filter>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>
  <circle cx="300" cy="310" r="210" fill="${spec.accentColor}" fill-opacity="0.12"/>
  <g filter="url(#shadow)">
    ${
      view === "front-back"
        ? `
    <!-- Back Chassis -->
    <rect x="278" y="112" width="194" height="388" rx="34" fill="${spec.backColor}" stroke="${spec.frameColor}" stroke-width="5"/>
    <rect x="282" y="116" width="186" height="380" rx="31" fill="url(#sheen)"/>
    ${renderCameraIsland(spec.cameraLayout, spec.frameColor)}
    <text x="375" y="420" text-anchor="middle" fill="#FFFFFF" fill-opacity="0.55" font-family="system-ui, sans-serif" font-size="13" font-weight="600" letter-spacing="1.5">${spec.brand.toUpperCase()}</text>
    <!-- Front Display -->
    <rect x="130" y="92" width="206" height="412" rx="36" fill="#09090B" stroke="${spec.frameColor}" stroke-width="5"/>
    <rect x="138" y="100" width="190" height="396" rx="29" fill="url(#scr)"/>
    <rect x="138" y="100" width="190" height="396" rx="29" fill="url(#sheen)"/>
    <rect x="206" y="112" width="54" height="12" rx="6" fill="#09090B"/>
    <text x="233" y="290" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="18" font-weight="700">${spec.model}</text>
    <text x="233" y="314" text-anchor="middle" fill="#FFFFFF" fill-opacity="0.72" font-family="system-ui, sans-serif" font-size="12" font-weight="500">40-Point QC Inspected</text>
    <rect x="203" y="482" width="60" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.5"/>
    `
        : `
    <!-- Angled Studio Back & Edge -->
    <rect x="196" y="94" width="212" height="412" rx="36" fill="${spec.backColor}" stroke="${spec.frameColor}" stroke-width="6"/>
    <rect x="202" y="100" width="200" height="400" rx="31" fill="url(#sheen)"/>
    ${renderCameraIsland(spec.cameraLayout, spec.frameColor).replaceAll("296", "218").replaceAll("320", "242").replaceAll("356", "278").replaceAll("374", "302").replaceAll("284", "211").replaceAll("298", "220").replaceAll("321", "243").replaceAll("322", "244").replaceAll("354", "276")}
    <text x="302" y="425" text-anchor="middle" fill="#FFFFFF" fill-opacity="0.65" font-family="system-ui, sans-serif" font-size="15" font-weight="600" letter-spacing="2">${spec.brand.toUpperCase()}</text>
    `
    }
  </g>
</svg>`;
}

const outDir = path.join(process.cwd(), "public", "samples");
fs.mkdirSync(outDir, { recursive: true });

for (const spec of SPECS) {
  fs.writeFileSync(path.join(outDir, spec.filename), generateSvg(spec, "front-back"), "utf8");
  const angleFile = spec.filename.replace(".svg", "-back.svg");
  fs.writeFileSync(path.join(outDir, angleFile), generateSvg(spec, "angle"), "utf8");
}

console.log(`Generated ${SPECS.length * 2} studio SVG assets in public/samples.`);
