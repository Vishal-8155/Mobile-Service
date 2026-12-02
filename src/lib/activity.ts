import { prisma } from "./prisma";
import { Prisma } from "@prisma/client";
import { invalidateAdminCache } from "./admin-cache";

export async function logActivity(params: {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  previousValue?: unknown;
  newValue?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
        previousValue:
          params.previousValue !== undefined
            ? (params.previousValue as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        newValue:
          params.newValue !== undefined
            ? (params.newValue as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        ipAddress: params.ipAddress ?? null,
      },
    });
    if (params.action !== "LOGIN") {
      invalidateAdminCache();
    }
  } catch (err) {
    console.error("ActivityLog error:", err);
  }
}

export async function createAdminNotification(params: {
  userId?: string | null;
  title: string;
  message: string;
  type?: "ORDER" | "ENQUIRY" | "STOCK" | "DELIVERY" | "SYSTEM";
  link?: string;
}) {
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId ?? null,
        title: params.title,
        message: params.message,
        type: params.type ?? "SYSTEM",
        link: params.link ?? null,
      },
    });
    invalidateAdminCache();
  } catch (err) {
    console.error("Notification error:", err);
  }
}
