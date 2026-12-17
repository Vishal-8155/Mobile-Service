import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans, JetBrains_Mono, Fraunces } from "next/font/google";
import { getPortalMetadata, getPortalMode } from "@/backend/lib/portal-mode";
import { NavigationProgress } from "@/frontend/components/NavigationProgress";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export function generateMetadata(): Metadata {
  const portalMeta = getPortalMetadata(getPortalMode());
  return {
    title: {
      default: portalMeta.titleDefault,
      template: portalMeta.titleTemplate,
    },
    description: portalMeta.description,
    icons: {
      icon: [
        { url: "/brand/trade-icon.png", type: "image/png" },
      ],
      shortcut: "/brand/trade-icon.png",
      apple: "/brand/trade-icon.png",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${jakarta.variable} ${fraunces.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-[#FAF8F4] text-zinc-900 antialiased">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
