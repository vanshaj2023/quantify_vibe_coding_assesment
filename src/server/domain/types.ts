export type BillingCycle = "MONTHLY" | "YEARLY";

export type SubscriptionStatus = "ACTIVE" | "PAUSED";

export type RenewalState = "RENEWING_SOON" | "OVERDUE" | "SCHEDULED";

export interface Subscription {
  id: string;
  serviceName: string;
  costCents: number;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  status: SubscriptionStatus;
  createdAt: string;
}

export interface SubscriptionView extends Subscription {
  monthlyCostCents: number;
  daysUntilRenewal: number;
  renewalState: RenewalState;
}

export interface DashboardMetrics {
  totalMonthlyBurnCents: number;
  upcomingRenewalsCount: number;
  activeCount: number;
  pausedCount: number;
}

export interface DashboardPayload {
  subscriptions: SubscriptionView[];
  metrics: DashboardMetrics;
  evaluatedAt: string;
  evaluatedOn: string;
  timeZone: string;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
}
