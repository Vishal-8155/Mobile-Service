import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import { DEFAULT_ROLES } from "./permissions";

const DEFAULT_RETURN_POLICY = `At TRADe, every pre-owned smartphone comes with a 7-Day Easy Replacement & Return Window from the date of delivery.

Eligible Reasons for Return:
1. Device differs in cosmetic condition grade or specifications from the listing.
2. Functional defect not disclosed in the device's 40-Point Inspection Report.
3. Device received in damaged transit condition (unboxing video recommended).

Conditions:
- Device must be returned with original security seal intact, all included accessories, and unlocked (no iCloud / Google FRP lock).
- Refunds are processed to the original payment method within 3–5 business days after warehouse QC verification.`;

const DEFAULT_WARRANTY_POLICY = `Every verified smartphone sold on TRADe includes a comprehensive 6-to-12 Month Hardware Warranty (exact duration is displayed on each product page).

What is Covered:
- Motherboard, processor, RAM, and storage failures.
- Display touch or panel malfunctions unrelated to physical impact or liquid damage.
- Speaker, microphone, charging IC, Wi-Fi, Bluetooth, and cellular antenna defects.

What is Not Covered:
- Physical drops, cracked screens, bent frames, or liquid/moisture ingress.
- Unauthorized third-party repairs or tampered warranty seals.
- Normal battery capacity wear over time.`;

const DEFAULT_TERMS = `Welcome to TRADe. By accessing or purchasing from our platform, you agree to these Terms of Service governed by the laws of India.

1. Product Accuracy: Each pre-owned smartphone is individually graded and inspected. Actual battery health and known cosmetic marks are disclosed transparently.
2. Pricing & GST: All listed prices are in Indian Rupees (INR ₹) and inclusive of applicable GST unless stated otherwise.
3. Order Fulfillment: Orders are confirmed upon successful payment verification or COD confirmation. Inventory is reserved at checkout and released if payment is not completed.
4. Jurisdiction: Any disputes are subject to the exclusive jurisdiction of courts in Gujarat, India.`;

const DEFAULT_PRIVACY = `TRADe respects your privacy and complies with applicable Indian data protection standards.

1. Data Collected: Name, mobile number, email, shipping address, and order/enquiry records needed to fulfill orders, warranty support, and delivery updates.
2. Payment Security: Card, UPI, and net-banking details are processed securely through Razorpay. We never store your card numbers or UPI PINs.
3. Device Privacy: Every pre-owned phone undergoes a certified multi-pass data wipe before inspection and sale.
4. Contact: For data deletion or support requests, email subhamhirani001@gmail.com.`;

async function fetchBusinessSettingsDirect() {
  let settings = await prisma.businessSetting.findUnique({
    where: { id: "default" },
  });

  if (!settings) {
    settings = await prisma.businessSetting.create({
      data: {
        id: "default",
        businessName: "TRADe",
        tagline: "Certified Pre-Owned Smartphones",
        logoUrl: "/brand/trade-logo.jpg",
        contactPhone: "+91 98750 27571",
        whatsappNumber: "919875027571",
        supportEmail: "subhamhirani001@gmail.com",
        returnPolicyText: DEFAULT_RETURN_POLICY,
        warrantyPolicyText: DEFAULT_WARRANTY_POLICY,
        termsText: DEFAULT_TERMS,
        privacyPolicyText: DEFAULT_PRIVACY,
      },
    });
  }

  return settings;
}

export async function getBusinessSettings() {
  try {
    return await getCachedBusinessSettings();
  } catch {
    return fetchBusinessSettingsDirect();
  }
}

const getCachedBusinessSettings = unstable_cache(
  fetchBusinessSettingsDirect,
  ["business-settings-default"],
  { revalidate: 120, tags: ["settings"] }
);

export async function ensureDefaultRoles() {
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: {
        name: role.name,
        displayName: role.displayName,
        description: role.description,
        isSystem: role.isSystem,
        permissions: role.permissions,
      },
    });
  }
}
