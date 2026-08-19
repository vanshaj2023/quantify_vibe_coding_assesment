import {
  formatBillingCycle,
  formatCalendarDate,
  formatCurrencyFromCents,
  formatDayCount,
} from "@/lib/format";
import type {
  SubscriptionStatus,
  SubscriptionView,
} from "@/server/domain/types";
import { RenewalBadge } from "./renewal-badge";
import { StatusToggle } from "./status-toggle";

interface SubscriptionRowProps {
  subscription: SubscriptionView;
  isPending: boolean;
  onStatusChange: (id: string, status: SubscriptionStatus) => void;
}

const ACCENT_BY_STATE: Record<SubscriptionView["renewalState"], string> = {
  RENEWING_SOON: "border-l-caution",
  OVERDUE: "border-l-danger",
  SCHEDULED: "border-l-transparent",
};

const TINT_BY_STATE: Record<SubscriptionView["renewalState"], string> = {
  RENEWING_SOON: "bg-caution/[0.05]",
  OVERDUE: "bg-danger/[0.05]",
  SCHEDULED: "",
};

const DAY_TONE_BY_STATE: Record<SubscriptionView["renewalState"], string> = {
  RENEWING_SOON: "text-caution",
  OVERDUE: "text-danger",
  SCHEDULED: "text-muted",
};

const CELL = "border-b border-line px-4 py-4 align-middle";

export function SubscriptionRow({
  subscription,
  isPending,
  onStatusChange,
}: SubscriptionRowProps) {
  const isPaused = subscription.status === "PAUSED";
  const isYearly = subscription.billingCycle === "YEARLY";

  /** The toggle keeps full contrast so a paused row can still be brought back. */
  const dataCell = `${CELL} transition-opacity duration-300 ${
    isPaused ? "opacity-40" : "opacity-100"
  }`;

  return (
    <tr
      data-row-id={subscription.id}
      className={`transition-colors duration-300 ${
        isPaused ? "" : TINT_BY_STATE[subscription.renewalState]
      }`}
    >
      <td
        className={`${dataCell} border-l-2 ${
          isPaused
            ? "border-l-transparent"
            : ACCENT_BY_STATE[subscription.renewalState]
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`font-medium ${isPaused ? "line-through decoration-1" : ""}`}
          >
            {subscription.serviceName}
          </span>
          {isPaused ? null : <RenewalBadge state={subscription.renewalState} />}
        </div>
      </td>

      <td className={`${dataCell} text-muted`}>
        {formatBillingCycle(subscription.billingCycle)}
      </td>

      <td className={`${dataCell} font-mono whitespace-nowrap`}>
        {formatCurrencyFromCents(subscription.costCents)}
      </td>

      <td
        className={`${dataCell} font-mono whitespace-nowrap ${
          isYearly ? "text-ink" : "text-muted"
        }`}
      >
        {formatCurrencyFromCents(subscription.monthlyCostCents)}
      </td>

      <td className={`${dataCell} whitespace-nowrap`}>
        <div className="flex flex-col">
          <span>{formatCalendarDate(subscription.nextRenewalDate)}</span>
          <span
            className={`text-xs ${
              isPaused
                ? "text-muted"
                : DAY_TONE_BY_STATE[subscription.renewalState]
            }`}
          >
            {formatDayCount(subscription.daysUntilRenewal)}
          </span>
        </div>
      </td>

      <td className={CELL}>
        <StatusToggle
          status={subscription.status}
          serviceName={subscription.serviceName}
          isPending={isPending}
          onChange={(status) => onStatusChange(subscription.id, status)}
        />
      </td>
    </tr>
  );
}
