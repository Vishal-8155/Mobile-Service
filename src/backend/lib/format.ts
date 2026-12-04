import type { OrderStatus, ProductCondition } from "@prisma/client";

export const DELIVERY_FEE = 199;
export const PLATFORM_FEE = 250;

export function calculateOrderFees(productPrice: number) {
  const buyerTotal = productPrice + DELIVERY_FEE + PLATFORM_FEE;
  const sellerPayout = Math.max(0, productPrice - DELIVERY_FEE - PLATFORM_FEE);
  return {
    deliveryFee: DELIVERY_FEE,
    platformFee: PLATFORM_FEE,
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
  PICKUP_ASSIGNED: "Pickup Assigned",
  PICKUP_VERIFICATION_PENDING: "Pickup Verification Pending",
  COLLECTED: "Device Collected",
  HANDOVER_PENDING: "Handover Pending",
  COMPLETED: "Completed",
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
