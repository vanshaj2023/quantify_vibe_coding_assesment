"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiRequestError, updateSubscriptionStatus } from "@/lib/api-client";
import { formatCalendarDate } from "@/lib/format";
import type {
  DashboardPayload,
  SubscriptionStatus,
} from "@/server/domain/types";
import { MetricsRow } from "./metrics-row";
import { SubscriptionForm } from "./subscription-form";
import { SubscriptionTable } from "./subscription-table";

interface DashboardProps {
  initialPayload: DashboardPayload;
}

export function Dashboard({ initialPayload }: DashboardProps) {
  const [payload, setPayload] = useState(initialPayload);
  const [pendingStatuses, setPendingStatuses] = useState<
    Record<string, SubscriptionStatus | undefined>
  >({});
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const context = gsap.context(() => {
      gsap.from("[data-reveal]", {
        opacity: 0,
        y: 24,
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
      });
    }, rootRef);

    return () => context.revert();
  }, []);

  /**
   * The clicked row flips to its new status immediately so the grey-out is
   * instant, while every number on the page keeps coming from the server
   * response that lands a moment later.
   */
  const subscriptions = useMemo(
    () =>
      payload.subscriptions.map((subscription) => {
        const optimisticStatus = pendingStatuses[subscription.id];

        return optimisticStatus
          ? { ...subscription, status: optimisticStatus }
          : subscription;
      }),
    [payload.subscriptions, pendingStatuses],
  );

  const pendingIds = useMemo(
    () => new Set(Object.keys(pendingStatuses)),
    [pendingStatuses],
  );

  async function handleStatusChange(
    id: string,
    status: SubscriptionStatus,
  ): Promise<void> {
    setError(null);
    setPendingStatuses((current) => ({ ...current, [id]: status }));

    try {
      setPayload(await updateSubscriptionStatus(id, status));
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : "Could not reach the server. Please try again.",
      );
    } finally {
      setPendingStatuses((current) => {
        const next = { ...current };
        delete next[id];

        return next;
      });
    }
  }

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-14"
    >
      <header data-reveal className="mb-8 sm:mb-11">
        <p className="text-muted text-[11px] tracking-[0.22em] uppercase">
          Personal finance
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Subscription Tracker
        </h1>
        <p className="text-muted mt-2 text-sm">
          Renewals and burn rate evaluated on{" "}
          {formatCalendarDate(payload.evaluatedOn)} ({payload.timeZone})
        </p>
      </header>

      <MetricsRow payload={payload} />
      <SubscriptionForm onCreated={setPayload} />

      {error ? (
        <p role="alert" className="text-danger mt-4 text-sm">
          {error}
        </p>
      ) : null}

      <SubscriptionTable
        subscriptions={subscriptions}
        pendingIds={pendingIds}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
