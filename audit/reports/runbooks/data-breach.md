# Runbook: Data Breach (DPDP Act / Rules 2025)

**Severity:** P0 · **Owner:** Founder / Data Fiduciary · **Legal Clock:** Notify DPB without delay; detailed report within **72 hours**

## 1. Scope of Sensitive Data in TRADe
- KYC ID photos (`idProofPhoto`), live selfies, blood group, shop geo-pins, IP/area, phone numbers, GST numbers, OTP logs, order history.

## 2. Immediate Containment (Hour 0–1)
1. Stop the leak:
   - If public bucket / URL exposure: set `trade-uploads` bucket to **Private** in Supabase Storage immediately.
   - If compromised API key / credential: execute `key-secret-rotation.md`.
   - If compromised account: execute `suspected-account-takeover.md`.
   - If vulnerable endpoint: disable route or roll back deploy (`bad-deploy-rollback.md`).
2. **Preserve evidence:** Do NOT wipe logs, DB tables, or Vercel/Supabase audit trails before capturing timestamps, IPs, and affected user IDs.

## 3. Assessment (Hour 1–12)
- Identify what data was accessed/exfiltrated, how many dealers/riders/admins are affected, and the attack vector.
- Engage legal counsel immediately.

## 4. Regulatory & User Notification (DPDP Rules 2025 — Verify with Counsel)
- **Without delay:** Intimate the Data Protection Board of India (DPB) and affected users (concise plain-language notice: nature of breach, likely consequences, mitigation steps, contact/Grievance Officer).
- **Within 72 hours:** Submit detailed report to DPB (facts, impact, remedial measures, findings).

## 5. Post-Incident
- Complete remediation, rotate all secrets, update `audit/reports/` findings, and conduct a security review before resuming normal operations.
