"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How does VeriCell verify each second-hand smartphone?",
    a: "Every phone goes through an in-house 40-point hardware and software diagnostic lab check covering display touch & True Tone, battery health capacity, cameras, speakers, microphones, charging port, Face ID/fingerprint, and official IMEI blacklist verification before listing.",
  },
  {
    q: "Are the photos and condition reports accurate for each device?",
    a: "Yes. Our QC technicians record display condition, body marks, battery health percentage, replaced or repaired parts (if any), and any visible scratches individually for every device. We never hide defects.",
  },
  {
    q: "What warranty and return policy do I get?",
    a: "All verified smartphones include 3 to 12 months of hardware warranty (clearly shown on every listing) plus a 7-day easy replacement or refund window if the device does not match its inspection report.",
  },
  {
    q: "Which payment methods are supported across India?",
    a: "You can pay securely using UPI (GPay, PhonePe, Paytm), Credit/Debit Cards, Net Banking via Razorpay, or Cash on Delivery (COD) on eligible orders.",
  },
  {
    q: "Do phones come with original boxes or chargers?",
    a: "Included accessories vary per device and are listed transparently under 'Accessories Included' on every product page—usually a verified fast charging cable and SIM ejector pin, plus original box/adapter when available.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
      {FAQS.map((item, idx) => {
        const open = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(open ? null : idx)}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-zinc-950 hover:bg-zinc-50 transition-colors"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${
                  open ? "rotate-180" : ""
                }`}
              />
            </button>
            {open && (
              <div className="px-6 pb-5 text-sm leading-relaxed text-zinc-600">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
