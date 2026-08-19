"use client";

import { type FormEvent, useState } from "react";
import { ApiRequestError, createSubscription } from "@/lib/api-client";
import type { BillingCycle, DashboardPayload } from "@/server/domain/types";

interface SubscriptionFormProps {
  onCreated: (payload: DashboardPayload) => void;
}

interface FormState {
  serviceName: string;
  cost: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
}

const EMPTY_FORM: FormState = {
  serviceName: "",
  cost: "",
  billingCycle: "MONTHLY",
  nextRenewalDate: "",
};

const labelClass = "text-[11px] tracking-[0.14em] text-muted uppercase";

const fieldClass =
  "w-full rounded-lg border border-line bg-raised px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent/70";

export function SubscriptionForm({ onCreated }: SubscriptionFormProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function update<Field extends keyof FormState>(
    field: Field,
    value: FormState[Field],
  ): void {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
    setNotice(null);
  }

  /**
   * The raw field values are posted untouched: parsing, normalization and
   * validation all belong to the server, so the form never guesses whether an
   * entry is acceptable.
   */
  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);

    try {
      onCreated(await createSubscription(form));
      setNotice(`${form.serviceName.trim()} is now being tracked.`);
      setForm(EMPTY_FORM);
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : "Could not reach the server. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      data-reveal
      className="border-line bg-surface rounded-card mt-4 border p-6 sm:p-7"
    >
      <h2 className="text-muted text-[11px] tracking-[0.18em] uppercase">
        Add a subscription
      </h2>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1fr)_auto] lg:items-end"
      >
        <div className="grid gap-2">
          <label htmlFor="serviceName" className={labelClass}>
            Service
          </label>
          <input
            id="serviceName"
            name="serviceName"
            type="text"
            autoComplete="off"
            placeholder="Netflix"
            maxLength={60}
            value={form.serviceName}
            onChange={(event) => update("serviceName", event.target.value)}
            className={fieldClass}
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="cost" className={labelClass}>
            Cost
          </label>
          <div className="relative">
            <span className="text-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm">
              ₹
            </span>
            <input
              id="cost"
              name="cost"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="649.00"
              value={form.cost}
              onChange={(event) => update("cost", event.target.value)}
              className={`${fieldClass} pl-8 font-mono`}
            />
          </div>
        </div>

        <div className="grid gap-2">
          <label htmlFor="billingCycle" className={labelClass}>
            Billing cycle
          </label>
          <div className="relative">
            <select
              id="billingCycle"
              name="billingCycle"
              value={form.billingCycle}
              onChange={(event) =>
                update("billingCycle", event.target.value as BillingCycle)
              }
              className={`${fieldClass} appearance-none pr-9`}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>
            <span className="text-muted pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs">
              ▾
            </span>
          </div>
        </div>

        <div className="grid gap-2">
          <label htmlFor="nextRenewalDate" className={labelClass}>
            Next renewal
          </label>
          <input
            id="nextRenewalDate"
            name="nextRenewalDate"
            type="date"
            value={form.nextRenewalDate}
            onChange={(event) => update("nextRenewalDate", event.target.value)}
            className={fieldClass}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-accent hover:bg-accent/90 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 lg:col-span-1"
        >
          {isSubmitting ? "Adding…" : "Add subscription"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="text-danger mt-4 text-sm">
          {error}
        </p>
      ) : null}

      {notice ? <p className="text-accent mt-4 text-sm">{notice}</p> : null}
    </section>
  );
}
