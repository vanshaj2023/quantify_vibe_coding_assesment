# Subscription Tracker & Renewal Dashboard

A personal finance dashboard that aggregates recurring SaaS and streaming subscriptions, tracks renewal dates, and monitors monthly cash-flow burn.

Pausing a subscription never deletes it. It greys the row instantly, writes the new state on the server, and drops that cost out of the Monthly Burn Rate, so the toggle works as a reversible savings simulation.

## Stack

Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · Zod · GSAP · JSON file persistence

## Running it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The store seeds itself with five sample subscriptions on the first request, so the dashboard has live renewals to look at immediately. Seed renewal dates are declared as day offsets, not fixed dates, so the seeded data stays relevant whenever the repo is cloned.

```bash
npm run build     # production build
npm run lint      # eslint
npx tsc --noEmit  # typecheck
```

Optional environment variable:

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_TIME_ZONE` | `Asia/Kolkata` | The business timezone that "today" is resolved in for renewal day counts. |

## Architecture

All business logic, calculation and validation lives on the server. The frontend renders what the server computed and captures user interaction, nothing more.

```
src/
├─ app/
│  ├─ page.tsx                                  server component, fetches the payload
│  └─ api/subscriptions/
│     ├─ route.ts                               GET, POST
│     └─ [id]/status/route.ts                   PATCH
├─ components/                                  presentation only
├─ lib/
│  ├─ api-client.ts                             typed fetch wrappers
│  └─ format.ts                                 currency and date display
└─ server/                                      the backend
   ├─ config.ts
   ├─ domain/
   │  ├─ types.ts
   │  ├─ schema.ts                              zod input validation
   │  ├─ cost-engine.ts                         billing cycle normalization
   │  └─ renewal-engine.ts                      calendar date arithmetic
   ├─ repository/
   │  ├─ seed.ts
   │  └─ subscription-repository.ts             JSON store, serialized writes
   └─ services/
      └─ dashboard-service.ts                   orchestration and metrics
```

The boundary is enforced by one rule: **`src/components/**` may import types from `src/server/domain/types` and nothing else under `src/server/`.** Everything under `src/server/` is reachable only through `src/app/api/*` and the server component in `page.tsx`. No component computes a burn rate, a monthly rate, or a day count.

### Cost Uniformity Engine

`src/server/domain/cost-engine.ts` normalizes every billing cycle to a comparable monthly rate:

```
MONTHLY -> cost
YEARLY  -> round(cost / 12)
```

Money is stored and summed as integer minor units (paise). Dividing an annual cost by 12 in floating point and then summing twenty rows accumulates visible error, so the conversion to a display string happens exactly once, in `src/lib/format.ts`. Rounding is applied per subscription rather than on the aggregate, which keeps the visible row costs reconciling with the dashboard total.

### Date Intersect Calculator

`src/server/domain/renewal-engine.ts` resolves the current instant to a calendar date in the configured business timezone, collapses both that date and the renewal date to UTC midnight, and subtracts. The result is an exact integer day count that never shifts with the time of day a request arrives or the timezone of the host.

The clock is injected, not read inside the engine. Each request captures `new Date()` once at the route boundary and threads it through, so every row in a response is evaluated against the same fixed current date, and the engine is testable without freezing global time.

Renewal state is then:

| Condition | State |
| --- | --- |
| status is `PAUSED` | `SCHEDULED` (a paused subscription raises no alert) |
| days remaining < 0 | `OVERDUE` |
| 0 to 7 days remaining | `RENEWING_SOON` |
| more than 7 days | `SCHEDULED` |

### Metrics

`src/server/services/dashboard-service.ts`:

```
totalMonthlyBurnCents = sum of monthly rates over ACTIVE subscriptions
upcomingRenewalsCount = count of RENEWING_SOON subscriptions
```

The `ACTIVE` filter is the whole pause mechanic. Nothing is removed from the collection; the aggregate simply stops counting paused rows, which is why resuming is free.

## API

Every response carries the fully recomputed dashboard, not just the record that changed, so the client has no reason to ever recalculate a metric locally and the grid can never drift out of sync with the cards.

| Method | Route | Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/subscriptions` | | `200` `DashboardPayload` |
| `POST` | `/api/subscriptions` | `{ serviceName, cost, billingCycle, nextRenewalDate }` | `201` `DashboardPayload` |
| `PATCH` | `/api/subscriptions/:id/status` | `{ status }` | `200` `DashboardPayload` |

```jsonc
// DashboardPayload
{
  "subscriptions": [
    {
      "id": "…",
      "serviceName": "Spotify Premium",
      "costCents": 118900,          // as entered, in minor units
      "billingCycle": "YEARLY",
      "nextRenewalDate": "2026-09-14",
      "status": "ACTIVE",
      "createdAt": "…",
      "monthlyCostCents": 9908,     // server-derived
      "daysUntilRenewal": 26,       // server-derived
      "renewalState": "SCHEDULED"   // server-derived
    }
  ],
  "metrics": {
    "totalMonthlyBurnCents": 242808,
    "upcomingRenewalsCount": 2,
    "activeCount": 4,
    "pausedCount": 1
  },
  "evaluatedAt": "2026-08-19T12:04:11.000Z",  // the instant used for this response
  "evaluatedOn": "2026-08-19",                // the business calendar date it resolved to
  "timeZone": "Asia/Kolkata"
}
```

Errors use a consistent shape, `{ error, code }`, with a message written for a human:

| Status | When |
| --- | --- |
| `400` | Validation failed or the body was not JSON |
| `404` | Unknown subscription id on `PATCH` |
| `500` | The store could not be read or written |

Validation is server-side and rejects: a blank or over-long service name, a cost that is missing, non-numeric, zero, negative, over 1,000,000, or carries more than two decimals, an unknown billing cycle, and a renewal date that is malformed or not a real calendar date (`2026-02-31` is refused). The form marks fields as required for convenience, but that is UX, not the gate.

## Frontend behaviour

`page.tsx` is a server component that calls the dashboard service directly, so first paint already carries real data with no loading flash. It hands the payload to a client component that holds it as the single piece of state; both mutations replace it with the payload the server returned.

The pause toggle flips the clicked row to its new status immediately, so the grey-out is instant, then reconciles with the server response. If the request fails, the optimistic state is dropped, the row snaps back to the truth, and the error is surfaced. The toggle keeps full contrast on a dimmed row so a paused subscription can still be brought back, and it is disabled while its own request is in flight.

Motion is GSAP: a staggered reveal on load, a count animation on the metric values so money visibly leaves the burn rate when something is paused, and an entrance for newly added rows.

## Decisions and assumptions

- **Route handlers instead of a separate backend service.** The architectural separation that matters is enforced by the `src/server/` boundary above. A second process would buy CORS setup and a second deployment without making the boundary any more real.
- **JSON file persistence** at `data/subscriptions.json`, created on first request and gitignored. It sits behind the `SubscriptionRepository` interface, so swapping in Postgres or Mongo is a single-file change. Writes are chained through a promise lock so two concurrent requests cannot read-modify-write over each other.
- **Single user, no auth.** The brief describes one user's subscriptions.
- **Single currency (INR).** Stored values are currency-agnostic minor units; only the formatter is locale-specific.
- **Renewal dates in the past are surfaced as `OVERDUE`** with their own red badge, and are deliberately excluded from the 7-day alert count, which follows the brief's "within 7 days of the current calendar date" literally.
- **Renewal dates are not auto-rolled forward** once they pass. A recurring billing job is outside the scope of the brief.
- **Rows are sorted by renewal urgency only, not by status,** so pausing greys a row in place instead of making it jump down the table.

## Verification

Backend behaviour was checked end to end against the running server: billing cycle normalization, the exact 7-day boundary (7 days in, 8 days out), overdue handling, the pause and resume cycle including that the record survives and the burn rate drops by exactly the paused subscription's monthly rate, persistence across a reread, and every validation rejection listed above, with a confirmation that nothing is written to the store by a rejected request.
