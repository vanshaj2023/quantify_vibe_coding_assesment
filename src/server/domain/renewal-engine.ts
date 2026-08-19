import { APP_TIME_ZONE } from "@/server/config";
import type { RenewalState, SubscriptionStatus } from "./types";

export const RENEWAL_ALERT_WINDOW_DAYS = 7;

const MILLISECONDS_PER_DAY = 86_400_000;
const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const calendarDateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export class InvalidCalendarDateError extends Error {
  constructor(value: string) {
    super(`Not a valid calendar date: ${value}`);
    this.name = "InvalidCalendarDateError";
  }
}

/** Parses a `YYYY-MM-DD` string to UTC midnight, rejecting impossible dates such as 2026-02-31. */
export function parseCalendarDate(value: string): Date | null {
  const match = CALENDAR_DATE_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  const isRealDate =
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day;

  return isRealDate ? parsed : null;
}

export function isCalendarDate(value: string): boolean {
  return parseCalendarDate(value) !== null;
}

/** Resolves an instant to the calendar date it falls on inside the business timezone. */
export function toCalendarDate(instant: Date): string {
  const parts = calendarDateParts.formatToParts(instant);
  const valueOf = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}`;
}

export function shiftCalendarDate(base: string, days: number): string {
  const parsed = parseCalendarDate(base);
  if (!parsed) {
    throw new InvalidCalendarDateError(base);
  }

  const shifted = new Date(parsed.getTime() + days * MILLISECONDS_PER_DAY);

  return shifted.toISOString().slice(0, 10);
}

/**
 * Whole-day gap between today and a renewal date. Both sides are collapsed to
 * UTC midnight before subtracting, so the count is an exact integer that never
 * shifts with the time of day the request happens to arrive.
 */
export function daysUntilRenewal(nextRenewalDate: string, now: Date): number {
  const renewal = parseCalendarDate(nextRenewalDate);
  if (!renewal) {
    throw new InvalidCalendarDateError(nextRenewalDate);
  }

  const today = parseCalendarDate(toCalendarDate(now));
  if (!today) {
    throw new InvalidCalendarDateError(toCalendarDate(now));
  }

  return Math.round(
    (renewal.getTime() - today.getTime()) / MILLISECONDS_PER_DAY,
  );
}

export function resolveRenewalState(
  daysRemaining: number,
  status: SubscriptionStatus,
): RenewalState {
  if (status === "PAUSED") {
    return "SCHEDULED";
  }

  if (daysRemaining < 0) {
    return "OVERDUE";
  }

  if (daysRemaining <= RENEWAL_ALERT_WINDOW_DAYS) {
    return "RENEWING_SOON";
  }

  return "SCHEDULED";
}
