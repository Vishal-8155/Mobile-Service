import Link from "next/link";
import { ShieldCheck, MessageCircle, Mail, MapPin, Phone } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/integrations";

interface FooterProps {
  businessName?: string;
  tagline?: string;
  contactPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export function Footer({
  businessName = "TRADe",
  tagline = "Certified Pre-Owned Smartphones",
  contactPhone = "+91 98765 43210",
  whatsappNumber = "919876543210",
  supportEmail = "subhamhirani001@gmail.com",
  address = "402, Tech Plaza, C.G. Road, Navrangpura",
  city = "Ahmedabad",
  state = "Gujarat",
  pincode = "380009",
}: FooterProps) {
  const waHref = buildWhatsAppLink(
    whatsappNumber,
    `Hi ${businessName} team, I would like assistance choosing a certified smartphone.`
  );

  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white text-zinc-600">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="flex h-10 items-center justify-center rounded-xl bg-black px-3 py-1.5">
                <img
                  src="/brand/trade-logo.jpg"
                  alt={businessName}
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div className="text-[11px] font-semibold text-blue-700">{tagline}</div>
            </Link>
            <p className="text-sm leading-relaxed text-zinc-500">
              India&apos;s transparent pre-owned smartphone store. Every device passes a 40-point hardware inspection, IMEI verification, and comes with dedicated warranty support.
            </p>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 mb-4">
              Shop by Category
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/mobiles" className="hover:text-zinc-950">All Smartphones</Link></li>
              <li><Link href="/brand/apple" className="hover:text-zinc-950">Apple iPhones</Link></li>
              <li><Link href="/brand/samsung" className="hover:text-zinc-950">Samsung Galaxy</Link></li>
              <li><Link href="/brand/oneplus" className="hover:text-zinc-950">OnePlus 5G</Link></li>
              <li><Link href="/brand/google-pixel" className="hover:text-zinc-950">Google Pixel</Link></li>
              <li><Link href="/mobiles?maxPrice=15000" className="hover:text-zinc-950">Under ₹15,000</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 mb-4">
              Customer Care &amp; Trust
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/track-order" className="hover:text-zinc-950">Track Your Order</Link></li>
              <li><Link href="/about" className="hover:text-zinc-950">Our 40-Point QC Check</Link></li>
              <li><Link href="/warranty-policy" className="hover:text-zinc-950">Warranty Policy</Link></li>
              <li><Link href="/return-policy" className="hover:text-zinc-950">7-Day Return Policy</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-zinc-950">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-zinc-950">Terms &amp; Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950 mb-4">
              Store &amp; Support
            </h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>{address}, {city}, {state} – {pincode}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>{contactPhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>{supportEmail}</span>
              </li>
              <li className="pt-2">
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Staff &amp; Owner Portal →</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-zinc-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400">
          <p>© {new Date().getFullYear()} {businessName}. All rights reserved. Prices in INR (₹) inclusive of GST.</p>
          <p>UPI • Credit/Debit Cards • Net Banking • Cash on Delivery</p>
        </div>
      </div>
    </footer>
  );
}
