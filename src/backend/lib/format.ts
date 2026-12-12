import type { OrderStatus, ProductCondition } from "@prisma/client";
import {
  isMonthlyOfferActive,
  PROMO_DELIVERY_FEE,
  PROMO_MOBILE_DISCOUNT,
  PROMO_PLATFORM_FEE,
} from "./promo";

export const DELIVERY_FEE = 199;
export const PLATFORM_FEE = 250;

export function calculateOrderFees(productPrice: number, now: Date = new Date()) {
  const offerActive = isMonthlyOfferActive(now);
  const deliveryFee = offerActive ? PROMO_DELIVERY_FEE : DELIVERY_FEE;
  const platformFee = offerActive ? PROMO_PLATFORM_FEE : PLATFORM_FEE;
  const sellerPayout = Math.max(0, productPrice - PLATFORM_FEE);
  const maxSafeDiscount = deliveryFee + platformFee + Math.min(productPrice, PLATFORM_FEE);
  const promoDiscount = offerActive
    ? Math.min(PROMO_MOBILE_DISCOUNT, productPrice, maxSafeDiscount)
    : 0;
  const discountedPrice = Math.max(0, productPrice - promoDiscount);
  const buyerTotal = discountedPrice + deliveryFee + platformFee;
  return {
    offerActive,
    deliveryFee,
    platformFee,
    promoDiscount,
    discountedPrice,
    buyerTotal,
    sellerPayout,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const CONDITION_LABELS: Record<ProductCondition, string> = {
  LIKE_NEW: "Like New",
  EXCELLENT: "Excellent",
  GOOD: "Good",
  FAIR: "Fair",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  RECEIVED: "Order Received",
  PICKUP_ASSIGNED: "Assigned",
  PICKUP_VERIFICATION_PENDING: "Accepted / Pickup Pending",
  COLLECTED: "Picked Up",
  HANDOVER_PENDING: "In Transit / Handover Pending",
  COMPLETED: "Delivered",
  FAILED: "Delivery Failed",
  CANCELLED: "Cancelled",
};

export const ORDER_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "RECEIVED", label: "Received" },
  { status: "PICKUP_ASSIGNED", label: "Pickup Assigned" },
  { status: "PICKUP_VERIFICATION_PENDING", label: "Pickup Verify" },
  { status: "COLLECTED", label: "Collected" },
  { status: "HANDOVER_PENDING", label: "Handover" },
  { status: "COMPLETED", label: "Completed" },
];

export function getOrderStepIndex(status: OrderStatus): number {
  return ORDER_STEPS.findIndex((s) => s.status === status);
}
