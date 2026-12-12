import type { OrderStatus, ReturnStatus } from "@prisma/client";

export const SELLER_HOLD_DAYS = 7;
export const DEFAULT_RIDER_CASH_CAP_PAISE = 50_000 * 100; // ₹50,000

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  RECEIVED: ["PICKUP_ASSIGNED", "CANCELLED"],
  PICKUP_ASSIGNED: ["PICKUP_VERIFICATION_PENDING", "RECEIVED", "FAILED", "CANCELLED"],
  PICKUP_VERIFICATION_PENDING: ["COLLECTED", "PICKUP_ASSIGNED", "FAILED", "CANCELLED"],
  COLLECTED: ["HANDOVER_PENDING", "COMPLETED", "FAILED"],
  HANDOVER_PENDING: ["COMPLETED", "FAILED"],
  COMPLETED: [],
  FAILED: ["PICKUP_ASSIGNED", "HANDOVER_PENDING", "CANCELLED"],
  CANCELLED: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface SettlementLedgerEntryInput {
  orderId: string;
  buyerId: string | null;
  sellerId: string | null;
  buyerTotalRupees: number;
  sellerPayoutRupees: number;
  deliveryFeeRupees: number;
  platformFeeRupees: number;
  promoDiscountRupees?: number;
}

export interface LedgerEntryDraft {
  orderId: string;
  userId: string | null;
  entryType: string;
  direction: "DEBIT" | "CREDIT";
  amountPaise: number;
  currency: "INR";
  note: string;
}

/**
 * Builds balanced double-entry ledger lines in integer paise for a completed COD order.
 * Guarantees SUM(DEBIT) === SUM(CREDIT).
 */
export function buildOrderSettlementLedgerEntries(
  input: SettlementLedgerEntryInput
): LedgerEntryDraft[] {
  const buyerTotalPaise = Math.max(0, Math.round(input.buyerTotalRupees * 100));
  const sellerPayoutPaise = Math.max(0, Math.round(input.sellerPayoutRupees * 100));
  const deliveryFeePaise = Math.max(0, Math.round(input.deliveryFeeRupees * 100));
  const netPlatformPaise = buyerTotalPaise - sellerPayoutPaise - deliveryFeePaise;

  const entries: LedgerEntryDraft[] = [
    {
      orderId: input.orderId,
      userId: input.buyerId,
      entryType: "BUYER_COD_COLLECTED",
      direction: "DEBIT",
      amountPaise: buyerTotalPaise,
      currency: "INR",
      note: "COD collected from buyer by delivery partner",
    },
    {
      orderId: input.orderId,
      userId: input.sellerId,
      entryType: "SELLER_PAYOUT_PAYABLE",
      direction: "CREDIT",
      amountPaise: sellerPayoutPaise,
      currency: "INR",
      note: "Net seller payout held for 7-day return window",
    },
    {
      orderId: input.orderId,
      userId: null,
      entryType: "DELIVERY_FEE_REVENUE",
      direction: "CREDIT",
      amountPaise: deliveryFeePaise,
      currency: "INR",
      note: "Delivery fee revenue",
    },
  ];

  if (netPlatformPaise >= 0) {
    entries.push({
      orderId: input.orderId,
      userId: null,
      entryType: "PLATFORM_FEE_REVENUE",
      direction: "CREDIT",
      amountPaise: netPlatformPaise,
      currency: "INR",
      note: "Net platform fee revenue (buyer + seller fees minus promo)",
    });
  } else {
    entries.push({
      orderId: input.orderId,
      userId: null,
      entryType: "PROMO_SUBSIDY_EXPENSE",
      direction: "DEBIT",
      amountPaise: Math.abs(netPlatformPaise),
      currency: "INR",
      note: "Platform promo subsidy offset",
    });
  }

  return entries;
}

export function isSellerPayoutEligible(params: {
  status: OrderStatus;
  returnStatus: ReturnStatus;
  handoverVerifiedAt: Date | null;
  now?: Date;
}): boolean {
  if (params.status !== "COMPLETED") return false;
  if (params.returnStatus !== "NONE" && params.returnStatus !== "REJECTED") {
    return false;
  }
  if (!params.handoverVerifiedAt) return false;
  const nowMs = (params.now ?? new Date()).getTime();
  const holdEndsMs =
    params.handoverVerifiedAt.getTime() + SELLER_HOLD_DAYS * 24 * 60 * 60 * 1000;
  return nowMs >= holdEndsMs;
}

export function isReturnWindowOpen(params: {
  status: OrderStatus;
  handoverVerifiedAt: Date | null;
  now?: Date;
}): boolean {
  if (params.status !== "COMPLETED" || !params.handoverVerifiedAt) return false;
  const nowMs = (params.now ?? new Date()).getTime();
  const windowMs = SELLER_HOLD_DAYS * 24 * 60 * 60 * 1000;
  return nowMs - params.handoverVerifiedAt.getTime() <= windowMs;
}

export function shouldMaskCompletedContacts(
  status: OrderStatus,
  updatedAt: Date,
  now: Date = new Date()
): boolean {
  if (status !== "COMPLETED") return false;
  return now.getTime() - updatedAt.getTime() > 24 * 60 * 60 * 1000;
}
