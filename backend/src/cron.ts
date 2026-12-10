import {
  runOtpIpRetentionJob,
  runSubscriptionExpiryJob,
} from "../../src/backend/lib/maintenance-jobs";

export interface ScheduledEvent {
  task?: "subscriptions" | "retention" | "all";
}

export async function handler(event: ScheduledEvent = {}) {
  const task = event.task || "all";
  const result: Record<string, unknown> = {
    ok: true,
    task,
    ranAt: new Date().toISOString(),
  };

  if (task === "subscriptions" || task === "all") {
    result.subscriptions = await runSubscriptionExpiryJob();
  }
  if (task === "retention" || task === "all") {
    result.retention = await runOtpIpRetentionJob();
  }

  return result;
}
