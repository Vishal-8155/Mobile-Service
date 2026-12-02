import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/store/StoreProvider";
import { NavigationLoader } from "@/components/store/NavigationLoader";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "TRADe Mobiles — Certified Pre-Owned Smartphones India",
    template: "%s | TRADe Mobiles",
  },
  description:
    "Shop 40-point lab-inspected second-hand and refurbished smartphones in India on TRADe Mobiles with verified battery health, clean IMEI check, and up to 12 months warranty.",
  icons: {
    icon: "/brand/trade-icon.jpg",
    shortcut: "/brand/trade-icon.jpg",
    apple: "/brand/trade-icon.jpg",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "TRADe Mobiles",
    title: "TRADe Mobiles — Certified Pre-Owned Smartphones India",
    description:
      "Lab-verified pre-owned smartphones from Apple, Samsung, OnePlus, Redmi, Google Pixel and more.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-IN"
      className={`${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FAFAFA] text-[#18181B]">
        <NavigationLoader />
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
