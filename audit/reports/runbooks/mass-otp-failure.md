# Runbook: Mass OTP Failure (Pickup / Handover / Return Stuck)

**Severity:** P0 · **Owner:** On-call Founder / Delivery Ops · **Impact:** Riders cannot collect or deliver phones/COD

## 1. Symptoms
- Multiple riders report Pickup OTP, Handover OTP, or Return OTP failing, timing out, or locked (`5 tries` exceeded).
- Orders stuck in `PICKUP_ASSIGNED` / `PICKUP_VERIFICATION_PENDING` / `COLLECTED` / `HANDOVER_PENDING`.

## 2. Immediate Triage
1. Check `/api/health` and Vercel logs for `/api/orders/[id]/otp` and `/api/delivery/orders/[id]/verify`.
2. Check if DB is unreachable or slow (`db-unavailable-or-paused.md`).
3. Check if an SMS/WhatsApp provider (when enabled) is down, rate-limited, or DLT-blocked.
4. Check if a recent deploy changed OTP hashing/comparison or rate-limit logic (`bad-deploy-rollback.md`).

## 3. Operational Mitigation (Keep Deliveries Moving)
- **If a rider hit the 5-attempt lockout on a legitimate handoff:**
  - Verify both Seller and Buyer via phone call; Admin can inspect/re-issue OTP or manually advance/verify in `/admin/orders` (log the override reason in `OrderEvent`).
- **If an external OTP channel (WhatsApp/SMS) is down:**
  - Fall back to in-app OTP display (authenticated party portal) until provider recovers.

## 4. Verify Recovery
- Place or test a sandbox/test order OTP flow end-to-end (`PICKUP_ASSIGNED` → `COLLECTED` → `COMPLETED`).
