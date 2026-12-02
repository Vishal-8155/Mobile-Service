import { ShieldCheck, Cpu, BatteryCharging, BadgeCheck, Lock, Truck } from "lucide-react";
import { getBusinessSettings } from "@/lib/settings";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const settings = await getBusinessSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar
        businessName={settings.businessName}
        announcementText={settings.announcementText}
        announcementActive={settings.announcementActive}
      />
      <main className="flex-1 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <section className="space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" /> About {settings.businessName}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight">
            Built for Radical Transparency in Pre-Owned Smartphones
          </h1>
          <p className="text-base text-zinc-600 leading-relaxed max-w-3xl">
            {settings.businessName} inspects, certifies, and warranties every individual smartphone in our lab before listing it for sale. Every battery health percentage, cosmetic mark, and hardware test is disclosed upfront—never guessed.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { icon: Cpu, title: "1. 40-Point Hardware Lab Check", desc: "Display touch grid, OLED burn-in check, True Tone, speakers, microphones, haptics, and sensors." },
            { icon: BatteryCharging, title: "2. Battery Load & Cycle Audit", desc: "We test peak discharge performance and list the true battery health percentage on every listing." },
            { icon: BadgeCheck, title: "3. IMEI & Ownership Verification", desc: "Every serial and IMEI is verified clean against loss/theft registries and carrier locks." },
            { icon: Lock, title: "4. Certified Data Wipe", desc: "Multi-pass factory sanitization ensures zero previous user data remains on any device." },
            { icon: ShieldCheck, title: "5. Dedicated Warranty Desk", desc: "Up to 12 months hardware warranty handled directly by our in-house technicians." },
            { icon: Truck, title: "6. Insured Pan-India Delivery", desc: "Tamper-proof sealed packaging shipped across India with live order tracking." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-zinc-200 bg-white p-6">
              <item.icon className="h-6 w-6 text-emerald-600 mb-3" />
              <h2 className="text-base font-bold text-zinc-950">{item.title}</h2>
              <p className="mt-1.5 text-sm text-zinc-600">{item.desc}</p>
            </div>
          ))}
        </section>

        <div className="rounded-3xl bg-zinc-950 text-white p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Ready to browse verified devices?</h2>
            <p className="text-sm text-zinc-300 mt-1">
              Filter by brand, RAM, storage, battery health, and condition grade.
            </p>
          </div>
          <Link
            href="/mobiles"
            className="rounded-full bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500"
          >
            Explore Catalogue
          </Link>
        </div>
      </main>
      <Footer
        businessName={settings.businessName}
        tagline={settings.tagline}
        contactPhone={settings.contactPhone}
        whatsappNumber={settings.whatsappNumber}
        supportEmail={settings.supportEmail}
        address={settings.address}
        city={settings.city}
        state={settings.state}
        pincode={settings.pincode}
      />
    </div>
  );
}
