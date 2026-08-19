import type { BillingCycle } from "@/server/domain/types";

const LOCALE = "en-IN";
const CURRENCY = "INR";

const currencyFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const calendarDateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatCurrencyFromCents(cents: number): string {
  return currencyFormatter.format(cents / 100);
}

export function formatCalendarDate(value: string): string {
  return calendarDateFormatter.format(new Date(`${value}T00:00:00.000Z`));
}

export function formatDayCount(days: number): string {
  if (days === 0) {
    return "renews today";
  }

  if (days === 1) {
    return "renews tomorrow";
  }

  if (days === -1) {
    return "1 day overdue";
  }

  if (days < 0) {
    return `${Math.abs(days)} days overdue`;
  }

  return `in ${days} days`;
}

export function formatBillingCycle(billingCycle: BillingCycle): string {
  return billingCycle === "MONTHLY" ? "Monthly" : "Yearly";
}
