# TRADe — Co-Founder Decisions Needed Before Pilot Launch

**Date:** 10 Dec 2026  
**Business Model Note:** Dealer subscription is **monthly (`₹1,999 / month`)**.

Before we open our first 1-city pilot, we need to align on the business, financial, legal, and operations decisions below.

---

## 1. Pricing, Promos & Rewards (Founders + CA)

1. **Monthly Offer Promo:**  
   Right now the 1st–2nd Sunday offer gives buyers ₹1,000 off the phone price plus 50% off fees without reducing the seller's payout—creating a **₹526 cash loss per order** before rider and return costs.  
   - **Decision:** Should we remove the ₹1,000 device discount and keep only a small fee discount (funded from a fixed marketing budget)?

2. **Monthly Subscription Policy (`₹1,999 / month`):**  
   - **Decision:** Should expired dealers get a short grace period (e.g., 3 days) or immediate pause on buying/selling, and is `₹1,999` inclusive or exclusive of 18% GST?

3. **100-Buy Business Tablet Reward:**  
   Giving a ~₹12,000 tablet after 100 buys can be gamed if two shops trade phones back and forth, and physical gifts have extra GST/TDS rules.  
   - **Decision:** Keep the physical tablet with strict eligibility rules (minimum phone price, multiple unique sellers, no returns), or switch to ₹5,000–₹7,500 in platform-fee credits?

---

## 2. Cash, Payouts & Dispute Rules (Founders + Ops + CA)

4. **Seller Payout Hold & Return Shipping Cost:**  
   Buyers have a 7-day return window, and orders are Cash on Delivery.  
   - **Decision:** Should we hold seller payouts for **7 days (+ 1 day buffer)** after delivery before releasing funds? And on valid defect/lock returns, who pays the ₹199 reverse pickup fee (seller or platform)?

5. **Rider Cash Limits & Pilot Order Cap:**  
   - **Decision:** Agree on pilot safety caps—recommended: **max ₹25,000 per order** and **max ₹50,000 cash-in-hand per rider**, with mandatory next-day bank/UPI deposit by 12:00 PM.

6. **Dispute Loss-Bearing Policy:**  
   - **Decision:** Who absorbs the loss if a phone is swapped, dead on arrival, or rider cash goes missing (seller, buyer, rider, or platform + transit insurance)?

---

## 3. Legal, Tax & Infrastructure Sign-Offs (Founders + CA + Lawyer)

7. **Company, GST/TCS & Cash Rules (CA):**  
   - Confirm company entity & bank account, GST/TCS (`0.5%`) registration for COD orders, whether fees (`₹199` / `₹250` / `₹1,999`) include GST, and daily cash collection limits under the Income-tax Act.  
   - Confirm we will keep online payments (Razorpay) **off** until split-settlement is approved.

8. **IMEI Verification & Legal Policies (Lawyer):**  
   - Confirm our process for checking phone IMEIs against the government stolen/blacklisted database (mandatory since Oct 2025).  
   - Approve Terms of Use, Privacy Notice, Dealer & Rider Agreements, Return Policy, and Grievance Officer details.

---

## Current Progress Note (`11 Dec 2026`)
- **Tech & Infrastructure Ready (`audit/pre-launch`):** Security fixes, IMEI + pickup checklists, mobile/desktop UI overhaul, and the AWS backend (`S3` + `Lambda` + scheduled maintenance in `ap-southeast-2`) are built and verified.
- **Waiting on Go-Live:** Founder sign-offs above (monthly subscription tax/GST terms, promo/reward rules, cash limits, CA/lawyer documents) plus wiring Vercel environment variables and pushing `audit/pre-launch` live to `main`.


