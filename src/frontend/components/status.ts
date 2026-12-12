import type { OrderStatus, ProductStatus, SubscriptionStatus } from "@prisma/client";

export const SUBSCRIPTION_STATUS_STYLES: Record<
  SubscriptionStatus,
  { label: string; badgeClass: string }
> = {
  ACTIVE: {
    label: "Active",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  EXPIRED: {
    label: "Expired",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  CANCELLED: {
    label: "Deactivated",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export const PRODUCT_STATUS_STYLES: Record<
  ProductStatus,
  { label: string; badgeClass: string }
> = {
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  PENDING_VERIFICATION: {
    label: "Pending Verification",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PUBLISHED: {
    label: "Available",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  RESERVED: {
    label: "Reserved",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  SOLD: {
    label: "Sold",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  ARCHIVED: {
    label: "Archived",
    badgeClass: "bg-zinc-100 text-zinc-500 border-zinc-200",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export const ORDER_STATUS_STYLES: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  RECEIVED: {
    label: "Order Received",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  PICKUP_ASSIGNED: {
    label: "Assigned",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  PICKUP_VERIFICATION_PENDING: {
    label: "Pickup Pending",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  COLLECTED: {
    label: "Picked Up",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  HANDOVER_PENDING: {
    label: "In Transit",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
  },
  COMPLETED: {
    label: "Delivered",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  FAILED: {
    label: "Delivery Failed",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-300",
  },
};
