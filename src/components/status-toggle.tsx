"use client";

import type { SubscriptionStatus } from "@/server/domain/types";

interface StatusToggleProps {
  status: SubscriptionStatus;
  serviceName: string;
  isPending: boolean;
  onChange: (next: SubscriptionStatus) => void;
}

export function StatusToggle({
  status,
  serviceName,
  isPending,
  onChange,
}: StatusToggleProps) {
  const isActive = status === "ACTIVE";

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={isActive}
        aria-label={`${isActive ? "Pause" : "Resume"} ${serviceName}`}
        disabled={isPending}
        onClick={() => onChange(isActive ? "PAUSED" : "ACTIVE")}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 disabled:cursor-wait ${
          isActive
            ? "border-accent/50 bg-accent/80"
            : "border-line-strong bg-raised"
        }`}
      >
        <span
          className={`absolute size-4 rounded-full bg-white transition-transform duration-200 ${
            isActive ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>

      <span className={`text-xs ${isActive ? "text-ink" : "text-muted"}`}>
        {isActive ? "Active" : "Paused"}
      </span>
    </div>
  );
}
