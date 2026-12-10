import type { SubscriptionStatus } from "@prisma/client";
import { subscriptionExpiry } from "./time";

export const SUBSCRIPTION_PRICE = 1999;
export const SUBSCRIPTION_DAYS = 30;

export function isSubscriptionActive(
  sub: { status: SubscriptionStatus; expiryDate: Date } | null | undefined,
  now: Date = new Date()
): boolean {
  if (!sub) return false;
  if (sub.status === "CANCELLED") return false;
  return now.getTime() < new Date(sub.expiryDate).getTime();
}

export function effectiveSubscriptionStatus(
  sub: { status: SubscriptionStatus; expiryDate: Date } | null | undefined,
  now: Date = new Date()
): SubscriptionStatus {
  if (!sub) return "EXPIRED";
  if (sub.status === "CANCELLED") return "CANCELLED";
  return now.getTime() < new Date(sub.expiryDate).getTime()
    ? "ACTIVE"
    : "EXPIRED";
}

export function computeRenewalDates(
  currentExpiry: Date | null | undefined,
  now: Date = new Date()
): { startDate: Date; expiryDate: Date } {
  const base =
    currentExpiry && new Date(currentExpiry).getTime() > now.getTime()
      ? new Date(currentExpiry)
      : now;
  return {
    startDate: base,
    expiryDate: subscriptionExpiry(base, SUBSCRIPTION_DAYS),
  };
}
