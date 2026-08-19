"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";
import type {
  SubscriptionStatus,
  SubscriptionView,
} from "@/server/domain/types";
import { SubscriptionRow } from "./subscription-row";

interface SubscriptionTableProps {
  subscriptions: SubscriptionView[];
  pendingIds: ReadonlySet<string>;
  onStatusChange: (id: string, status: SubscriptionStatus) => void;
}

const COLUMNS = [
  "Service",
  "Billing cycle",
  "Cost",
  "Monthly rate",
  "Next renewal",
  "Status",
];

export function SubscriptionTable({
  subscriptions,
  pendingIds,
  onStatusChange,
}: SubscriptionTableProps) {
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const body = bodyRef.current;

    if (knownIdsRef.current === null) {
      knownIdsRef.current = new Set(
        subscriptions.map((subscription) => subscription.id),
      );

      return;
    }

    const knownIds = knownIdsRef.current;
    const freshRows = subscriptions
      .filter((subscription) => !knownIds.has(subscription.id))
      .map((subscription) => {
        knownIds.add(subscription.id);

        return body?.querySelector(`[data-row-id="${subscription.id}"]`);
      })
      .filter((row): row is Element => Boolean(row));

    if (freshRows.length === 0) {
      return;
    }

    const tween = gsap.from(freshRows, {
      opacity: 0,
      y: -10,
      duration: 0.45,
      stagger: 0.06,
      ease: "power3.out",
    });

    return () => {
      tween.kill();
    };
  }, [subscriptions]);

  return (
    <section
      data-reveal
      className="border-line bg-surface rounded-card mt-4 border"
    >
      <header className="border-line flex items-center justify-between border-b px-6 py-4">
        <h2 className="text-muted text-[11px] tracking-[0.18em] uppercase">
          Subscriptions
        </h2>
        <span className="text-muted font-mono text-xs">
          {subscriptions.length}
        </span>
      </header>

      {subscriptions.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium">Nothing tracked yet</p>
          <p className="text-muted mx-auto mt-2 max-w-sm text-sm">
            Add your first recurring service above and the burn rate will start
            filling in.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                {COLUMNS.map((column, index) => (
                  <th
                    key={column}
                    scope="col"
                    className={`border-line text-muted border-b px-4 py-3 text-left text-[11px] font-medium tracking-[0.14em] uppercase ${
                      index === 0 ? "border-l-2 border-l-transparent" : ""
                    }`}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {subscriptions.map((subscription) => (
                <SubscriptionRow
                  key={subscription.id}
                  subscription={subscription}
                  isPending={pendingIds.has(subscription.id)}
                  onStatusChange={onStatusChange}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
