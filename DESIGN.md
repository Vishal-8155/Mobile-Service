# TRADe Design System & Visual Audit

## Marketplace discovery

The counter staff member needs to show two models to a walk-in buyer without revealing wholesale prices. The purchasing dealer needs the same specifications alongside prices and a cash on delivery total. These are working personas based on the existing portal flows and screenshots. They have not been validated in interviews.

| Moment | Design decision | Usability check |
| --- | --- | --- |
| Sign in | A studio image identifies the phone marketplace. On small screens the form follows a short banner. | Can the dealer find help, check a password and recover from failed verification? |
| Browse | A forest masthead identifies the customer display. Dealer results show price controls. The result count reflects active filters. | Can a shopper remove just the network filter while keeping storage? |
| Compare | Two columns show the same attributes in the same order. Selection lasts for the current results. | Can a shopper compare two models and open one using only the keyboard? |
| Inspect | A missing photo gets a labeled illustration. Original listing photos fit inside the viewer. | Can the shopper inspect the edges, zoom and return to the gallery? |
| Order | The dealer sees the price before photos on mobile. The fee breakdown and total precede the final action. | Can the dealer explain the amount due and recover from a rejected order? |

The review drew on the existing storefront, [Cashify’s phone catalog](https://www.cashify.in/buy-refurbished-mobile-phones), [Behance marketplace references](https://behance.net/gallery/220418795/DAJAJA-STORE) and [Pinterest electronics storefronts](https://www.pinterest.com/ideas/electronics-ecommerce-ui/956004034146/). TRADe keeps brand search, device condition and storage prominent. The studio artwork is reserved for sign-in.

## 1. Visual Identity & Rationale
- **Palette (`#0A2E23` Forest + `#059669` Brand Emerald + `#047857` Primary + `#0142FC` 5G Badge Only):** High-trust B2B commerce palette combining crisp white elevated cards over warm neutral surfaces (`#FAF8F4` storefront, `#F5F7F6` operations), emerald green (`#059669`) on the `TRADe` mark and interactive controls, deep forest green (`#0A2E23`) for Admin command chrome, and `#0142FC` reserved exclusively for `5G` network badges.
- **Typography:**
  - `Plus Jakarta Sans` (`--font-jakarta`): Crisp geometric UI copy across forms, tables, and buttons.
  - `Fraunces` (`--font-display`): Editorial serif character on catalog storefront headings (`Smartphones`, `Buy Mobiles`).
  - `JetBrains Mono` (`--font-jetbrains`): Order IDs (`TRD-...`), IMEI checksums, 6-digit OTPs, and currency (`tabular-nums`).
- **Responsive Layout Switching (`md:` / `lg:`):**
  - **Mobile (`< 768px` / `< 1024px`):** Single-column stacked cards (`md:hidden` / `lg:hidden`), 2×2 filter dropdowns, and fixed bottom navigation bars (`Display | Buy | Sell | Rewards | Account` for Dealers; `Overview | Orders | Users | Create` for Admins; Quick Tiles for Delivery Riders).
  - **Desktop (`>= 1024px`):** Persistent left sidebar in Admin (`w-60`), left facet filter rail in Catalog, and full multi-column tables (`hidden md:block` / `hidden lg:block`).

---

## 2. Visual Audit Scorecard (Current Codebase)

| Dimension | Score | Evidence & Notes |
| :--- | :---: | :--- |
| 1. Color Consistency | 8/10 | Forest/emerald/zinc tokens unified in `globals.css` (`--brand-forest`, `--brand-emerald`); Promo slider uses matched gradient fades. |
| 2. Typography Hierarchy | 9/10 | `Fraunces` catalog headings + `Plus Jakarta Sans` UI + `JetBrains Mono` (`tabular-nums`) for INR/OTPs/IDs. |
| 3. Spacing Rhythm | 8/10 | 4px scale (`gap-2/3/4`, `p-4 sm:p-5`); `/display/[slug]` tightened to `space-y-3`; `SellForm` date labels aligned 1-line. |
| 4. Component Consistency | 8/10 | Shared `.input` tokens, unified pill badges (`status.ts`), uniform equal-height grid cards (`h-full`) on `/account`. |
| 5. Responsive Behavior | 9/10 | Verified across `360×800`, `768×1024`, `1280×800`: zero overflow, mobile bottom navs outside `backdrop-blur` headers, card/table switching on all Admin & Dealer views. |
| 6. Dark / Light Surface Strategy | 7/10 | Deliberate light-mode workspace with high-contrast `#0A2E23` dark sidebar; full dark-mode toggle is intentionally omitted for B2B daylight retail legibility. |
| 7. Animation | 9/10 | Restrained: subtle route progress bar (`route-bar-slide`), slider transition (`duration-500`), online status dot pulse. |
| 8. Accessibility | 8/10 | Semantic `<nav aria-label>`, role switches, `focus-visible` emerald rings in `globals.css`; room to add skip-to-content link. |
| 9. Information Density | 9/10 | Customer View hides wholesale `₹` / B2B banners cleanly; Admin Overview separates KPIs, trend chart, queues, and funnel cleanly. |
| 10. Polish | 8/10 | Active tab highlighting in `DealerMobileNav` + `AdminShell`, relative & IST durations, empty/loading/disabled states verified. |

---

## 3. AI-Slop Check
- **No purple-to-blue SaaS defaults:** Uses forest green `#0A2E23` and emerald `#047857` tailored to refurb commerce.
- **No gratuitous glassmorphism:** Cards are crisp solid white `#FFFFFF` with `border-zinc-200` (`backdrop-blur` used only on sticky chrome bars).
- **No unnecessary scroll animations:** Instant server-rendered layouts with responsive breakpoints.
