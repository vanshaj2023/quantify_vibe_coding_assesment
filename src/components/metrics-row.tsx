import type { DashboardPayload } from "@/server/domain/types";
import { MetricCard } from "./metric-card";

interface MetricsRowProps {
  payload: DashboardPayload;
}

function describeBurn(payload: DashboardPayload): string {
  const { activeCount, pausedCount } = payload.metrics;
  const active = `${activeCount} active ${activeCount === 1 ? "subscription" : "subscriptions"}`;

  return pausedCount === 0
    ? active
    : `${active}, ${pausedCount} paused and excluded`;
}

function describeRenewals(payload: DashboardPayload): string {
  const dueSoon = payload.subscriptions.filter(
    (subscription) => subscription.renewalState === "RENEWING_SOON",
  );

  if (dueSoon.length === 0) {
    return "Nothing due in the next 7 days";
  }

  return dueSoon.map((subscription) => subscription.serviceName).join(", ");
}

export function MetricsRow({ payload }: MetricsRowProps) {
  const { metrics } = payload;

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <MetricCard
        label="Total monthly burn rate"
        value={metrics.totalMonthlyBurnCents}
        format="currency"
        caption={describeBurn(payload)}
      />
      <MetricCard
        label="Renewals in next 7 days"
        value={metrics.upcomingRenewalsCount}
        format="integer"
        caption={describeRenewals(payload)}
        tone={metrics.upcomingRenewalsCount > 0 ? "caution" : "default"}
      />
    </section>
  );
}
