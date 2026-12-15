# TRADe Verified Specs Auto-Fill — Design Spec

> **Status:** Approved Concept Preview — Deferred for Future Implementation (2026-12-15)  
> **Implementation Plan:** `docs/superpowers/plans/2026-12-15-hybrid-mobile-specs-autofill.md`  
> **Stitch Design System:** `TRADe Emerald B2B System` (`projects/9682405508859792154` / `assets/12812281849570701067`)  
> **Stitch Screen:** `TRADe - List Mobile for Sale` (`screens/96da0793242e41fa8edb97ff3e1d231a`)

---

## 1. Two-Tier Auto-Fill Flow

```mermaid
flowchart TD
    S["1. Dealer selects Brand (e.g. Apple) & picks Model (e.g. iPhone 15)"] --> Q["GET /api/specs?brandId=...&q=..."]
    Q --> DB{"Found in Supabase\nMobileSpec?"}
    DB -->|"Yes (< 5ms, 0 credits)"| FILL["Auto-fill 4G/5G, RAM pills, Storage pills,\nOfficial Color pills, Model Numbers, Verified Specs"]
    DB -->|"No (Cache miss)"| EXT{"Seller taps\nFetch via MobileAPI?"}
    EXT -->|"Yes (1 call, 2.5s timeout)"| API["MobileAPI.dev /devices/search/\n(strip image_b64 cleanly)"]
    API --> SAVE["Normalize & save once\ninto Supabase MobileSpec"]
    SAVE --> FILL
    EXT -->|"No / Timeout fallback"| MAN["Editable manual spec inputs"]
```

---

## 2. Form Auto-Fill Mapping (`SellForm.tsx`)

| Section | Field | Source & Behavior |
|---|---|---|
| **1. Device Identity** | **Brand** | Custom emerald selector (`Apple`, `Samsung`, `OnePlus`, etc.) |
| | **Phone Model Picker** | Searchable brand-filtered model list (live match as you type, plus 1-click MobileAPI lookup on cache miss) |
| | **Model Number** | Auto-suggested chips from verified variants (`A3090`, `A2846`, `A3089`) or custom entry |
| **2. Verified Variants** | **Official Color (`Product.color`)** | Clickable color pills with swatch dots (`Black`, `Blue`, `Green`, `Yellow`, `Pink`) + optional `"Other"` |
| | **RAM & Storage** | One-tap factory variant pills (`6GB`, `128GB` / `256GB` / `512GB`), still editable |
| | **Network (`4G`/`5G`)** | Auto-selected from factory specs (`#0142FC` for `5G`) |
| | **Factory Specifications** | Clean mint summary card (`Display`, `Chip`, `Camera`, `Battery`) with `Edit` toggle |
| **3. Unit Specifics** | **Condition, Usage, Bill, Price, IMEI, Photos** | Entered per unit; **IMEI hash** enforces duplicate-unit check instead of blocking shared model numbers |

---

## 3. Database Storage & Performance Guarantees

- **Measured Supabase DB Size (2026-12-15):** `13 MB` (`Product`: 6 rows / `184 kB`, `MobileSpec`: 13 rows).
- **No Base64 Bloat:** `image_b64` from `MobileAPI.dev` is discarded immediately and **never stored in PostgreSQL**.
- **Minimal Footprint:** Each normalized `MobileSpec` row is ~550 bytes (`800` seeded phones ≈ `0.55 MB`, `2,000` cached phones ≈ `1.4 MB`).
- **Zero Storefront Impact:** `/mobiles`, `/display`, and `/product/[slug]` never call external APIs or scan `MobileSpec`; only `SellForm` queries `MobileSpec` via the indexed `(brandSlug, modelName)` / `(brandSlug, releaseYear)` lookup (`< 5ms`).
