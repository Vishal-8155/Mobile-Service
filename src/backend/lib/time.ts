const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the UTC Date corresponding to 00:00:00 IST on the IST calendar day of `date`.
 */
export function startOfDayIST(date: Date = new Date()): Date {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();
  return new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);
}

/**
 * Returns midnight IST after `days` calendar days from `start`.
 */
export function subscriptionExpiry(start: Date = new Date(), days = 30): Date {
  const ist = new Date(start.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate() + days;
  return new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);
}

export function formatIST(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatDateIST(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Formats elapsed time between two dates as compact human text (e.g. "18m", "2h 15m", "1d 4h").
 */
export function formatDuration(
  start: Date | string,
  end: Date | string = new Date()
): string {
  const s = typeof start === "string" ? new Date(start) : start;
  const e = typeof end === "string" ? new Date(end) : end;
  const totalMins = Math.max(0, Math.floor((e.getTime() - s.getTime()) / 60000));
  if (totalMins < 1) return "< 1m";
  if (totalMins < 60) return `${totalMins}m`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}
