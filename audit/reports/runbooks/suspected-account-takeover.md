# Runbook: Suspected Account Takeover (Dealer / Rider / Admin)

**Severity:** P0 · **Owner:** Founder / Owner · **Target Containment:** < 10 min

## 1. Symptoms
- User reports unauthorized orders, listings, Portal PIN changes, or password change.
- Admin sees unexpected `clean-inventory`, user creation, or subscription overrides.

## 2. Immediate Containment
1. **If Admin/Owner account compromised:**
   - Rotate `AUTH_SECRET` immediately (`key-secret-rotation.md`) — this logs out **every** session platform-wide.
   - Disable the compromised admin in DB (`User.isActive = false`) and increment `User.tokenVersion` (`tokenVersion = tokenVersion + 1`).
2. **If Dealer or Delivery Partner compromised:**
   - In `/admin/users` (or Supabase SQL Editor), set `isActive = false` and increment `tokenVersion` by 1 to invalidate their JWTs immediately.
   - Force password reset and Portal PIN reset.

## 3. Assess Blast Radius
- Check `Order` and `OrderEvent` for any orders placed, cancelled, or OTP-verified during the window.
- Check `LedgerEntry` and `SubscriptionRenewal` for unauthorized financial/subscription changes.
- Check `Product` for fraudulent listings.
- If a rider was compromised: alert sellers/buyers on active `PICKUP_ASSIGNED` / `COLLECTED` orders **not** to hand over phones or cash.

## 4. Recovery & Prevention
- Verify victim's identity via phone/video before re-enabling account.
- If admin takeover occurred, audit all `OWNER`/`SUPER_ADMIN` accounts and enable MFA (once implemented).
