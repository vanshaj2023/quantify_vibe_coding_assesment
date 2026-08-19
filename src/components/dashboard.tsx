"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { formatCalendarDate } from "@/lib/format";
import type { DashboardPayload } from "@/server/domain/types";
import { MetricsRow } from "./metrics-row";
import { SubscriptionForm } from "./subscription-form";
import { SubscriptionTable } from "./subscription-table";

interface DashboardProps {
  initialPayload: DashboardPayload;
}

export function Dashboard({ initialPayload }: DashboardProps) {
  const [payload, setPayload] = useState(initialPayload);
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
      <SubscriptionTable subscriptions={payload.subscriptions} />
    </div>
  );
}
