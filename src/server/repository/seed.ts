import { randomUUID } from "node:crypto";
import { toMinorUnits } from "@/server/domain/cost-engine";
import {
  shiftCalendarDate,
  toCalendarDate,
} from "@/server/domain/renewal-engine";
import type {
  BillingCycle,
  Subscription,
  SubscriptionStatus,
} from "@/server/domain/types";

interface SeedTemplate {
  serviceName: string;
  cost: number;
  billingCycle: BillingCycle;
  renewsInDays: number;
  status: SubscriptionStatus;
}

/**
 * Renewal dates are declared as offsets rather than fixed dates so a fresh
 * clone always boots with a dashboard that has live renewals to look at.
 */
const SEED_TEMPLATES: SeedTemplate[] = [
  {
    serviceName: "Netflix",
    cost: 649,
    billingCycle: "MONTHLY",
    renewsInDays: 3,
    status: "ACTIVE",
  },
  {
    serviceName: "Notion Plus",
    cost: 830,
    billingCycle: "MONTHLY",
    renewsInDays: 6,
    status: "ACTIVE",
  },
  {
    serviceName: "Spotify Premium",
    cost: 1189,
    billingCycle: "YEARLY",
    renewsInDays: 26,
    status: "ACTIVE",
  },
  {
    serviceName: "GitHub Copilot",
    cost: 850,
    billingCycle: "MONTHLY",
    renewsInDays: 19,
    status: "ACTIVE",
  },
  {
    serviceName: "Adobe Creative Cloud",
    cost: 21384,
    billingCycle: "YEARLY",
    renewsInDays: 74,
    status: "PAUSED",
  },
];

export function buildSeedSubscriptions(now: Date): Subscription[] {
  const today = toCalendarDate(now);
  const createdAt = now.toISOString();

  return SEED_TEMPLATES.map((template) => ({
    id: randomUUID(),
    serviceName: template.serviceName,
    costCents: toMinorUnits(template.cost),
    billingCycle: template.billingCycle,
    nextRenewalDate: shiftCalendarDate(today, template.renewsInDays),
    status: template.status,
    createdAt,
  }));
}
