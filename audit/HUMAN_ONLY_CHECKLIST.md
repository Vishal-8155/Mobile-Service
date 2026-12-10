# Human-only checklist (agents cannot do or verify these)

Tick these off in parallel with the code work. Items marked **GATE** block the first real user.

## Accounts, plans, access
- [ ] **GATE** Vercel on **Pro** (Hobby is non-commercial only — F1). Remove "Hobby" assumptions from any README.
- [ ] **GATE** Supabase on **Pro or higher** (Free auto-pauses after ~7 days of low activity — F3; also gets backups and support). Then retire the keepalive hack and keep only a real uptime monitor.
- [ ] Confirm Vercel function region is Mumbai (or nearest) and the app uses the Supabase **pooler** connection string.
- [ ] MFA (hardware key or authenticator) on Vercel, Supabase, Cloudflare, GitHub, domain registrar, email, payment gateway. Recovery codes stored offline, held by **two** people.
- [ ] Separate Supabase projects for staging and prod; Vercel preview env points to staging only.
- [ ] Supabase dashboard review: RLS advisors clean, storage buckets private where required, SSL enforced, network restrictions considered.
- [ ] Do one **restore drill** from backup into a scratch project; time it. Copy storage-bucket contents somewhere off-platform monthly.

## Company, tax, banking (CA)
- [ ] **GATE** Operating entity registered (Pvt Ltd/LLP) and bank current account opened.
- [ ] **GATE** GST position decided with the CA: operator registration + TCS (0.5%, s.52) if the platform collects consideration; GST on delivery fee, platform fee, subscription; are your fee figures inclusive or exclusive of GST; who issues the invoice for each phone sale; margin-scheme applicability for used phones.
- [ ] Cash rules: cap on cash a rider may collect per order/per dealer-day, and cash-payment limits for dealers, under the **Income-tax Act 2025** (verify section numbers — F10).
- [ ] Tax treatment of the Business Tablet reward and of rider payouts (TDS).
- [ ] Decide funds flow: COD remittance to sellers, and — if online payments are added — use an **RBI-authorised payment aggregator's** marketplace/split-settlement product (F7), not your own pooled account.

## Legal (lawyer)
- [ ] **GATE** Terms of Use; Privacy Notice; Dealer Agreement; Rider Agreement (classification question under the Social Security Code — F8); Refund/Return/Dispute policy; IMEI & prohibited-goods policy; Grievance officer appointment (E-Commerce Rules).
- [ ] **GATE** Written opinion/plan for the IMEI duty (F5): who is the obligated entity, how to access the blacklist database, fees, evidence retention.
- [ ] DPDP readiness plan with milestones before **13 May 2027** (F4); breach runbook signed off; processors' DPAs collected.
- [ ] Law-enforcement request procedure.
- [ ] Trademark search/filing for the brand; domain ownership under the company, not an individual.

## Operations
- [ ] **GATE** Decide loss-bearing policy for disputes (who pays when a phone is swapped, DOA, or cash is short).
- [ ] Goods-in-transit insurance quote (and cyber cover) for the pilot.
- [ ] Rider KYC/police-verification policy, onboarding training, SOS process, payout schedule.
- [ ] Support channel + hours + named person on call; dispute SLA.
- [ ] If SMS is used: complete India's required sender/template registration with your provider (confirm current TRAI rules). If WhatsApp: Business verification via a Meta BSP and template approval.
- [ ] Email: SPF, DKIM, DMARC on the sending domain; `security@` and `grievance@` mailboxes; `security.txt`.

## Before public launch
- [ ] Independent penetration test; fix P0/P1 findings; retest.
- [ ] Pilot (one city, 15–30 dealers, 2–5 riders, order-value cap, manual review of every order for 2 weeks) completed against the success/kill criteria in `audit/reports/delivery-ops.md`.
- [ ] Public status page and incident-comms template ready.
