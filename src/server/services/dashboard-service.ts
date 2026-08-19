import { randomUUID } from "node:crypto";
import { APP_TIME_ZONE } from "@/server/config";
import {
  normalizeToMonthlyCents,
  toMinorUnits,
} from "@/server/domain/cost-engine";
import {
  daysUntilRenewal,
  resolveRenewalState,
  toCalendarDate,
} from "@/server/domain/renewal-engine";
import type { CreateSubscriptionInput } from "@/server/domain/schema";
import type {
  DashboardMetrics,
  DashboardPayload,
  Subscription,
  SubscriptionStatus,
  SubscriptionView,
} from "@/server/domain/types";
import { buildSeedSubscriptions } from "@/server/repository/seed";
import { subscriptionRepository } from "@/server/repository/subscription-repository";

export class SubscriptionNotFoundError extends Error {
  constructor(id: string) {
    super(`Subscription not found: ${id}`);
    this.name = "SubscriptionNotFoundError";
  }
}

function toView(subscription: Subscription, now: Date): SubscriptionView {
  const daysRemaining = daysUntilRenewal(subscription.nextRenewalDate, now);

  return {
    ...subscription,
    monthlyCostCents: normalizeToMonthlyCents(
      subscription.costCents,
      subscription.billingCycle,
    ),
    daysUntilRenewal: daysRemaining,
    renewalState: resolveRenewalState(daysRemaining, subscription.status),
  };
}

/**
 * Ordered by renewal urgency only. Status is deliberately not a sort key so
 * pausing a row greys it in place instead of making it jump down the table.
 */
function compareByUrgency(a: SubscriptionView, b: SubscriptionView): number {
  if (a.daysUntilRenewal !== b.daysUntilRenewal) {
    return a.daysUntilRenewal - b.daysUntilRenewal;
  }

  return a.serviceName.localeCompare(b.serviceName);
}

/**
 * Paused subscriptions are kept in the collection but excluded from the burn
 * rate, which is what makes pausing a reversible savings simulation instead of
 * a delete.
 */
function calculateMetrics(views: SubscriptionView[]): DashboardMetrics {
  return views.reduce<DashboardMetrics>(
    (metrics, view) => {
      if (view.status === "ACTIVE") {
        metrics.totalMonthlyBurnCents += view.monthlyCostCents;
        metrics.activeCount += 1;
      } else {
        metrics.pausedCount += 1;
      }

      if (view.renewalState === "RENEWING_SOON") {
        metrics.upcomingRenewalsCount += 1;
      }

      return metrics;
    },
    {
      totalMonthlyBurnCents: 0,
      upcomingRenewalsCount: 0,
      activeCount: 0,
      pausedCount: 0,
    },
  );
}

function buildPayload(
  subscriptions: Subscription[],
  now: Date,
): DashboardPayload {
  const views = subscriptions
    .map((subscription) => toView(subscription, now))
    .sort(compareByUrgency);

  return {
    subscriptions: views,
    metrics: calculateMetrics(views),
    evaluatedAt: now.toISOString(),
    evaluatedOn: toCalendarDate(now),
    timeZone: APP_TIME_ZONE,
  };
}

async function readStore(now: Date): Promise<Subscription[]> {
  const stored = await subscriptionRepository.findAll();
  if (stored) {
    return stored;
  }

  const seeded = buildSeedSubscriptions(now);
  await subscriptionRepository.replaceAll(seeded);

  return seeded;
}

export async function getDashboard(now: Date): Promise<DashboardPayload> {
  return buildPayload(await readStore(now), now);
}

export async function createSubscription(
  input: CreateSubscriptionInput,
  now: Date,
): Promise<DashboardPayload> {
  await readStore(now);

  const subscription: Subscription = {
    id: randomUUID(),
    serviceName: input.serviceName,
    costCents: toMinorUnits(input.cost),
    billingCycle: input.billingCycle,
    nextRenewalDate: input.nextRenewalDate,
    status: "ACTIVE",
    createdAt: now.toISOString(),
  };

  return buildPayload(await subscriptionRepository.insert(subscription), now);
}

export async function setSubscriptionStatus(
  id: string,
  status: SubscriptionStatus,
  now: Date,
): Promise<DashboardPayload> {
  await readStore(now);

  const updated = await subscriptionRepository.updateStatus(id, status);
  if (!updated) {
    throw new SubscriptionNotFoundError(id);
  }

  return buildPayload(updated, now);
}
