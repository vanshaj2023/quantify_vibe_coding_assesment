import type { RenewalState } from "@/server/domain/types";

interface BadgeStyle {
  label: string;
  className: string;
}

const BADGES: Record<RenewalState, BadgeStyle | null> = {
  RENEWING_SOON: {
    label: "Renewing Soon",
    className: "border-caution/40 bg-caution/10 text-caution",
  },
  OVERDUE: {
    label: "Overdue",
    className: "border-danger/40 bg-danger/10 text-danger",
  },
  SCHEDULED: null,
};

export function RenewalBadge({ state }: { state: RenewalState }) {
  const badge = BADGES[state];

  if (!badge) {
    return null;
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
    >
      {badge.label}
    </span>
  );
}
