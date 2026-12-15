import Courier from "@trycourier/courier";
import { after } from "next/server";
import { formatINR } from "@/backend/lib/format";
import { formatDateIST, formatIST } from "@/backend/lib/time";

export const COURIER_TEMPLATES = {
  WELCOME: "trade-welcome",
  OTP: "trade-otp",
  PROGRESS: "trade-order-progress",
  DELIVERED: "trade-order-delivered",
  ALERTS: "trade-account-alerts",
} as const;

export interface CourierRecipientInput {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  shopName?: string | null;
  username?: string | null;
  accountType?: string | null;
}

export interface CourierOrderSummary {
  id: string;
  orderNumber: string;
  productTitle: string;
  price: number;
  buyerTotal: number;
  sellerPayout: number;
}

let cachedClient: Courier | null = null;
let cachedApiKey: string | null = null;

export function isCourierConfigured(): boolean {
  return Boolean(process.env.COURIER_API_KEY?.trim());
}

export function getCourierClient(overrideKey?: string): Courier | null {
  const apiKey = (overrideKey ?? process.env.COURIER_API_KEY)?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new Courier({ apiKey, maxRetries: 0 });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function toE164India(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  if (phone.trim().startsWith("+") && digits.length >= 10) {
    return `+${digits}`;
  }
  return undefined;
}

function getMarketplaceBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_MARKETPLACE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "https://trade-mobiles.vercel.app"
  ).replace(/\/+$/, "");
}

function getRiderBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_RIDER_URL?.trim() ||
    "https://trade-mobiles-rider.vercel.app"
  ).replace(/\/+$/, "");
}

function getAdminBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ADMIN_URL?.trim() ||
    "https://trade-mobiles-admin.vercel.app"
  ).replace(/\/+$/, "");
}

function runCourierAsync(task: () => Promise<void>): void {
  try {
    after(async () => {
      try {
        await task();
      } catch (err) {
        console.error("Courier background dispatch error:", err);
      }
    });
  } catch {
    void task().catch((err) => {
      console.error("Courier async fallback error:", err);
    });
  }
}

export function buildCourierSendPayload(params: {
  recipient: CourierRecipientInput;
  template: string;
  data: Record<string, unknown>;
  channels?: string[];
  idempotencyKey: string;
  timeoutMs?: number;
  tags?: string[];
}) {
  const email = params.recipient.email?.trim() || undefined;
  const phoneNumber = toE164India(params.recipient.phone);
  return {
    request: {
      message: {
        to: {
          user_id: params.recipient.id,
          ...(email ? { email } : {}),
          ...(phoneNumber ? { phone_number: phoneNumber } : {}),
          ...(params.recipient.name ? { name: params.recipient.name } : {}),
        },
        template: params.template,
        data: params.data,
        routing: {
          method: "single" as const,
          channels: params.channels ?? ["email"],
        },
        ...(params.timeoutMs
          ? { timeout: { message: params.timeoutMs } }
          : {}),
        ...(params.tags?.length ? { metadata: { tags: params.tags } } : {}),
      },
      "Idempotency-Key": params.idempotencyKey,
    },
    hasEmail: Boolean(email),
  };
}

async function dispatchSend(params: {
  recipient: CourierRecipientInput;
  template: string;
  data: Record<string, unknown>;
  channels?: string[];
  idempotencyKey: string;
  timeoutMs?: number;
  tags?: string[];
  awaitInline?: boolean;
}): Promise<void> {
  const client = getCourierClient();
  if (!client) return;
  const { request, hasEmail } = buildCourierSendPayload(params);
  // Email is the only active provider today; skip gracefully until SMS/WhatsApp/Push providers are connected.
  if (!hasEmail) return;

  const exec = async () => {
    await client.send.message(request, { maxRetries: 0 });
  };

  if (params.awaitInline) {
    await exec();
  } else {
    runCourierAsync(exec);
  }
}

export function syncCourierProfileAsync(recipient: CourierRecipientInput): void {
  const client = getCourierClient();
  if (!client) return;
  const email = recipient.email?.trim();
  const phoneNumber = toE164India(recipient.phone);
  if (!email && !phoneNumber) return;

  runCourierAsync(async () => {
    await client.profiles.create(
      recipient.id,
      {
        profile: {
          name: recipient.name,
          ...(email ? { email } : {}),
          ...(phoneNumber ? { phone_number: phoneNumber } : {}),
          ...(recipient.shopName ? { shopName: recipient.shopName } : {}),
          ...(recipient.username ? { username: recipient.username } : {}),
          ...(recipient.accountType ? { accountType: recipient.accountType } : {}),
        },
      },
      { maxRetries: 0 }
    );
  });
}

export function notifyWelcomeCourier(params: {
  recipient: CourierRecipientInput;
  role: "SHOP" | "RIDER";
  planSummary: string;
  partnerCode?: string;
}): void {
  syncCourierProfileAsync(params.recipient);
  const isRider = params.role === "RIDER";
  const loginUrl = isRider
    ? `${getRiderBaseUrl()}/delivery/login`
    : `${getMarketplaceBaseUrl()}/login`;

  void dispatchSend({
    recipient: params.recipient,
    template: COURIER_TEMPLATES.WELCOME,
    idempotencyKey: `welcome-${params.role.toLowerCase()}-${params.recipient.id}`,
    tags: ["welcome", params.role.toLowerCase()],
    data: {
      name: params.recipient.name,
      roleTitle: isRider ? "Delivery Partner" : "Shop Owner",
      welcomeSummary: isRider
        ? `Your delivery partner account (${params.partnerCode || "Rider"}) is active. Toggle Online to receive pickup assignments and verify handovers with OTP.`
        : `Your shop (${params.recipient.shopName || params.recipient.name}) is active on TRADe. Toggle between Customer Display Mode and Dealer Buy/Sell Mode securely with your Portal PIN.`,
      username: params.recipient.username || "assigned-id",
      portalName: isRider ? "TRADe Rider PWA" : "TRADe Marketplace & Dealer Portal",
      planSummary: params.planSummary,
      ctaLabel: isRider ? "Open Rider Portal" : "Sign In to TRADe",
      loginUrl,
    },
  });
}

export function notifyOrderOtpCourier(params: {
  recipient: CourierRecipientInput;
  order: Pick<CourierOrderSummary, "id" | "orderNumber" | "productTitle">;
  otpType: "PICKUP" | "HANDOVER" | "RETURN_PICKUP";
  otpCode: string;
  validUntil: Date;
  requestNonce: string;
}): void {
  const labels: Record<typeof params.otpType, string> = {
    PICKUP: "Seller Pickup OTP",
    HANDOVER: "Delivery Handover OTP",
    RETURN_PICKUP: "Return Pickup OTP",
  };
  void dispatchSend({
    recipient: params.recipient,
    template: COURIER_TEMPLATES.OTP,
    channels: ["sms", "email"],
    timeoutMs: 300_000,
    idempotencyKey: `otp-${params.order.id}-${params.otpType}-${params.requestNonce}`,
    tags: ["otp", params.otpType.toLowerCase()],
    data: {
      otpTypeLabel: labels[params.otpType],
      otpCode: params.otpCode,
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      validUntilIST: formatIST(params.validUntil),
      orderUrl: `${getMarketplaceBaseUrl()}/orders/${params.order.id}`,
    },
  });
}

export function notifyOrderBookedCourier(params: {
  order: CourierOrderSummary;
  buyer: CourierRecipientInput;
  seller: CourierRecipientInput;
  pickupOtp: string;
  pickupValidUntil: Date;
}): void {
  const orderUrl = `${getMarketplaceBaseUrl()}/orders/${params.order.id}`;

  // Double-blind: Buyer sees COD payable only; never Seller shop identity or Pickup OTP
  void dispatchSend({
    recipient: params.buyer,
    template: COURIER_TEMPLATES.PROGRESS,
    idempotencyKey: `order-booked-buyer-${params.order.id}`,
    tags: ["orders", "booked", "buyer"],
    data: {
      subjectLine: `Order Confirmed: ${params.order.orderNumber} (${params.order.productTitle})`,
      headline: "Order Booked — Cash on Delivery",
      summaryText:
        "Your COD order is confirmed against TRADe Verified Stock. We will notify you as soon as pickup is verified and send your Handover OTP.",
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      stageLabel: "Order Placed (Awaiting Pickup Assignment)",
      amountLine: `Total Payable (COD): ${formatINR(params.order.buyerTotal)}`,
      ctaLabel: "Track Order",
      orderUrl,
    },
  });

  // Double-blind: Seller sees net receivable only; never Buyer shop details
  void dispatchSend({
    recipient: params.seller,
    template: COURIER_TEMPLATES.PROGRESS,
    idempotencyKey: `order-booked-seller-${params.order.id}`,
    tags: ["orders", "booked", "seller"],
    data: {
      subjectLine: `New Sale Order: ${params.order.orderNumber} (${params.order.productTitle})`,
      headline: "You Have a New Sale Order!",
      summaryText:
        "A shop has booked your listed smartphone. Keep the device charged and ready with your Pickup OTP for the TRADe runner.",
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      stageLabel: "Pickup Pending Assignment",
      amountLine: `Net Seller Receivable: ${formatINR(params.order.sellerPayout)}`,
      ctaLabel: "View Sale & Pickup OTP",
      orderUrl,
    },
  });

  notifyOrderOtpCourier({
    recipient: params.seller,
    order: params.order,
    otpType: "PICKUP",
    otpCode: params.pickupOtp,
    validUntil: params.pickupValidUntil,
    requestNonce: `booked-${params.order.id}`,
  });
}

export function notifyOrderTransitCourier(params: {
  recipient: CourierRecipientInput;
  role: "BUYER" | "SELLER" | "RIDER";
  order: Pick<CourierOrderSummary, "id" | "orderNumber" | "productTitle" | "buyerTotal">;
  stage: "PICKUP_ASSIGNED" | "PICKUP_ACCEPTED" | "COLLECTED" | "IN_TRANSIT" | "REASSIGNED";
  riderName?: string | null;
  nonce?: string;
}): void {
  const isRider = params.role === "RIDER";
  const orderUrl = isRider
    ? `${getRiderBaseUrl()}/delivery/orders/${params.order.id}`
    : `${getMarketplaceBaseUrl()}/orders/${params.order.id}`;

  const copyMap: Record<
    typeof params.stage,
    { subject: string; headline: string; summary: string; stageLabel: string }
  > = {
    PICKUP_ASSIGNED: isRider
      ? {
          subject: `New Pickup Assigned: ${params.order.orderNumber}`,
          headline: "New Delivery Pickup Assigned",
          summary: `Accept pickup for ${params.order.productTitle} and verify Seller Pickup OTP at collection.`,
          stageLabel: "Pickup Assigned",
        }
      : {
          subject: `Pickup Partner Assigned: ${params.order.orderNumber}`,
          headline: "Pickup Runner Assigned",
          summary: `${params.riderName || "A TRADe runner"} has been assigned to collect ${params.order.productTitle}. Keep your Pickup OTP ready.`,
          stageLabel: "Pickup Assigned",
        },
    PICKUP_ACCEPTED: {
      subject: `Runner Heading for Pickup: ${params.order.orderNumber}`,
      headline: "Runner Accepted Pickup",
      summary: `${params.riderName || "The delivery partner"} accepted the order and is on the way to your shop for pickup verification.`,
      stageLabel: "Out for Pickup",
    },
    COLLECTED: {
      subject:
        params.role === "BUYER"
          ? `On the Way: ${params.order.productTitle} (${params.order.orderNumber})`
          : `Mobile Picked Up: ${params.order.orderNumber}`,
      headline:
        params.role === "BUYER"
          ? "Mobile Picked Up & Out for Delivery"
          : "Mobile Collected by TRADe Runner",
      summary:
        params.role === "BUYER"
          ? `${params.riderName || "Your delivery partner"} verified the device inspection and picked up ${params.order.productTitle}. Your Handover OTP has been generated.`
          : `${params.riderName || "The runner"} verified Pickup OTP and collected ${params.order.productTitle}.`,
      stageLabel: "Collected / Out for Delivery",
    },
    IN_TRANSIT: {
      subject: `Rider On the Way: ${params.order.orderNumber}`,
      headline: "Your Order is In Transit to Your Shop",
      summary: `${params.riderName || "Your delivery partner"} is heading to your shop with ${params.order.productTitle}. Keep Cash on Delivery (${formatINR(params.order.buyerTotal)}) and your 6-digit Handover OTP ready.`,
      stageLabel: "In Transit / Handover Pending",
    },
    REASSIGNED: {
      subject: `Delivery Reassigned: ${params.order.orderNumber}`,
      headline: "Delivery Partner Updated",
      summary: `Order ${params.order.orderNumber} (${params.order.productTitle}) has been assigned to ${params.riderName || "an active runner"}.`,
      stageLabel: "Delivery Reassigned",
    },
  };

  const copy = copyMap[params.stage];
  void dispatchSend({
    recipient: params.recipient,
    template: COURIER_TEMPLATES.PROGRESS,
    idempotencyKey: `transit-${params.order.id}-${params.role.toLowerCase()}-${params.stage}-${params.nonce || "1"}`,
    tags: ["orders", "transit", params.stage.toLowerCase()],
    data: {
      subjectLine: copy.subject,
      headline: copy.headline,
      summaryText: copy.summary,
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      stageLabel: copy.stageLabel,
      amountLine:
        params.role === "BUYER" || isRider
          ? `COD Payable: ${formatINR(params.order.buyerTotal)}`
          : "Status: Handled via TRADe Fulfillment",
      ctaLabel: isRider ? "Open Delivery Order" : "Track Order",
      orderUrl,
    },
  });
}

export function notifyOrderDeliveredCourier(params: {
  order: CourierOrderSummary;
  buyer: CourierRecipientInput;
  seller: CourierRecipientInput;
  deliveredAt: Date;
  warrantyEndsAt: Date;
  payoutEligibleAt: Date;
}): void {
  const orderUrl = `${getMarketplaceBaseUrl()}/orders/${params.order.id}`;
  const deliveredAtIST = formatIST(params.deliveredAt);

  void dispatchSend({
    recipient: params.buyer,
    template: COURIER_TEMPLATES.DELIVERED,
    idempotencyKey: `delivered-buyer-${params.order.id}`,
    tags: ["orders", "delivered", "buyer"],
    data: {
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      summaryText:
        "Handover OTP verified and COD payment collected. Inspect the smartphone within your 7-day checking warranty window.",
      settlementLine: `COD Paid: ${formatINR(params.order.buyerTotal)}`,
      deliveredAtIST,
      protectionLine: `7-Day Checking Warranty active until ${formatDateIST(params.warrantyEndsAt)} IST`,
      orderUrl,
    },
  });

  void dispatchSend({
    recipient: params.seller,
    template: COURIER_TEMPLATES.DELIVERED,
    idempotencyKey: `delivered-seller-${params.order.id}`,
    tags: ["orders", "delivered", "seller"],
    data: {
      orderNumber: params.order.orderNumber,
      productTitle: params.order.productTitle,
      summaryText:
        "Buyer Handover OTP verified and delivery completed. Your net seller payout will unlock automatically after the 7-day checking warranty hold if no return is filed.",
      settlementLine: `Net Receivable: ${formatINR(params.order.sellerPayout)}`,
      deliveredAtIST,
      protectionLine: `Payout Hold Releases: ${formatDateIST(params.payoutEligibleAt)} IST`,
      orderUrl,
    },
  });
}

export function notifyAccountAlertCourier(params: {
  recipient: CourierRecipientInput;
  subjectLine: string;
  headline: string;
  messageBody: string;
  highlightBox: string;
  ctaLabel: string;
  ctaUrl: string;
  idempotencyKey: string;
  tags: string[];
  awaitInline?: boolean;
}): Promise<void> {
  return dispatchSend({
    recipient: params.recipient,
    template: COURIER_TEMPLATES.ALERTS,
    idempotencyKey: params.idempotencyKey,
    tags: params.tags,
    awaitInline: params.awaitInline,
    data: {
      subjectLine: params.subjectLine,
      headline: params.headline,
      messageBody: params.messageBody,
      highlightBox: params.highlightBox,
      ctaLabel: params.ctaLabel,
      ctaUrl: params.ctaUrl,
    },
  });
}

export function getMarketplaceOrderUrl(orderId: string): string {
  return `${getMarketplaceBaseUrl()}/orders/${orderId}`;
}

export function getMarketplaceAccountUrl(): string {
  return `${getMarketplaceBaseUrl()}/account`;
}

export function getMarketplaceProductUrl(slug: string): string {
  return `${getMarketplaceBaseUrl()}/product/${slug}`;
}

export function getRiderOrderUrl(orderId: string): string {
  return `${getRiderBaseUrl()}/delivery/orders/${orderId}`;
}

export function getAdminOrderUrl(orderId: string): string {
  return `${getAdminBaseUrl()}/admin/orders/${orderId}`;
}
