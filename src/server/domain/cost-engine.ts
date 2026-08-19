import type { BillingCycle } from "./types";

const MONTHS_PER_YEAR = 12;

/**
 * Normalizes any billing cycle to a comparable monthly rate in minor units.
 * Rounding is applied per subscription rather than on the aggregate so the
 * visible row costs always reconcile with the dashboard total.
 */
export function normalizeToMonthlyCents(
  costCents: number,
  billingCycle: BillingCycle,
): number {
  if (billingCycle === "YEARLY") {
    return Math.round(costCents / MONTHS_PER_YEAR);
  }

  return costCents;
}

export function toMinorUnits(majorUnits: number): number {
  return Math.round(majorUnits * 100);
}
