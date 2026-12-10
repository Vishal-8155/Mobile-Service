const IST_OFFSET_MS = 330 * 60 * 1000;

export const PROMO_DELIVERY_FEE = 99;
export const PROMO_PLATFORM_FEE = 125;
export const PROMO_MOBILE_DISCOUNT = 1000;

function getIstParts(now: Date = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth(), // 0-indexed
    day: ist.getUTCDate(),
  };
}

/**
 * Returns the day-of-month (1..14) of the second Sunday for the given year & 0-indexed month.
 */
export function getSecondSundayDate(year: number, monthIndex: number): number {
  const firstDayOfWeek = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay(); // 0 = Sun
  const firstSunday = firstDayOfWeek === 0 ? 1 : 8 - firstDayOfWeek;
  return firstSunday + 7;
}

/**
 * Monthly Offer is active from the 1st date of every month through the 2nd Sunday (inclusive) in IST.
 */
export function isMonthlyOfferActive(now: Date = new Date()): boolean {
  const { year, month, day } = getIstParts(now);
  const secondSunday = getSecondSundayDate(year, month);
  return day >= 1 && day <= secondSunday;
}

export function getMonthlyOfferWindowLabel(now: Date = new Date()): string {
  const { year, month } = getIstParts(now);
  const secondSunday = getSecondSundayDate(year, month);
  const monthName = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month, 1)));
  return `1 ${monthName} – ${secondSunday} ${monthName}`;
}
