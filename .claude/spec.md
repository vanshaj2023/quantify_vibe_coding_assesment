# Spec: Subscription Tracker & Renewal Dashboard

Source: `Vibe Coding _ Q __ IIIT BBSR _ Set-B.pdf` (Quantiphi Vibe Coding Round, Set B)
Hard deadline: 11:00 AM, 19 Aug. Public GitHub repo link submitted on Unstop. No commits after 11:00.

---

## 1. What is being graded

Two things, in this order:

1. **Server-side ownership of logic.** The brief is explicit: "All business logic, calculations, validations, and computations should be implemented on the server side. The frontend should primarily handle presentation and user interactions." So every rupee of arithmetic, every date diff, every validation lives behind an API boundary. The React tree must never compute a burn rate or a day count.
2. **The Vibe Check.** Pausing a subscription must (a) not delete it, (b) instantly grey the row, (c) trigger a real backend state change that removes its cost from the Monthly Burn Rate. This is the one requirement that is trivially demoable and trivially failable, so it gets built to work end to end, not faked client-side.

Secondary but scored: clean frontend/backend separation, incremental commits that read like a build log, and the viva (you have to explain it after).

---

## 2. Stack decision

**Next.js (App Router) + TypeScript strict + Tailwind, with Route Handlers as the backend and a `src/server/` domain layer.**

The tradeoff versus a separate FastAPI service: a split repo reads as "more backend" to a skimming reviewer, but costs CORS setup, two processes, two dependency installs, and a second deploy inside a 90 minute window. Route Handlers are genuinely server-side execution, and the architectural separation that actually matters is enforced by the folder boundary: `src/server/` holds all logic and is imported only by `src/app/api/*`. Components import nothing from `src/server/` except types. That gives the same reviewable separation at a fraction of the setup cost. Single repo wins.

Persistence: JSON file at `data/subscriptions.json` behind a repository module. Not in-memory, because dev-server hot reload wipes module singletons mid-demo. Not Mongo, because a connection string is a live dependency and a failure mode you do not want at 10:55.

---

## 3. Data model

```ts
export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type SubscriptionStatus = 'ACTIVE' | 'PAUSED';
export type RenewalState = 'RENEWING_SOON' | 'OVERDUE' | 'SCHEDULED';

export interface Subscription {
  id: string;
  serviceName: string;
  costCents: number;          // stored in minor units, integer
  billingCycle: BillingCycle;
  nextRenewalDate: string;    // 'YYYY-MM-DD'
  status: SubscriptionStatus;
  createdAt: string;          // ISO
}

export interface SubscriptionView extends Subscription {
  monthlyCostCents: number;   // server-derived
  daysUntilRenewal: number;   // server-derived
  renewalState: RenewalState; // server-derived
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
  evaluatedAt: string;        // the fixed current date used for this response
}
```

Money is stored and summed as integer minor units. Float rupees drift once you divide an annual cost by 12 and sum twenty rows, and a burn rate that ends in `.30000000000000004` in the viva is a bad look. Conversion to a display string happens once, in `src/lib/format.ts`.

---

## 4. Server logic

### 4.1 Cost Uniformity Engine (`src/server/domain/cost-engine.ts`)

```
normalizeToMonthlyCents(costCents, billingCycle):
  MONTHLY -> costCents
  YEARLY  -> Math.round(costCents / 12)
```

Yearly is normalized down to a monthly rate so both cycles are comparable in one metric. Rounding is applied per subscription before summing, so the displayed row cost and the total always reconcile (sum-then-round would leave the total a rupee off the visible rows).

### 4.2 Date Intersect Calculator (`src/server/domain/renewal-engine.ts`)

```
daysUntilRenewal(nextRenewalDate, now):
  parse 'YYYY-MM-DD' into UTC midnight
  floor `now` to UTC midnight
  return (renewalUTC - todayUTC) / 86_400_000
```

Both sides are floored to UTC midnight before subtracting, so the result is an exact integer day count and never shifts because the request happened at 11 PM local. `now` is **injected**, not read inside the function: the brief says "against a fixed current date", and one clock value is captured per request and threaded through, so every row in a response is evaluated against the same instant. It is also what makes the engine testable without freezing global time.

```
renewalState(days, status):
  status === 'PAUSED' -> 'SCHEDULED'   // a paused sub raises no alert
  days < 0            -> 'OVERDUE'
  days <= 7           -> 'RENEWING_SOON'
  else                -> 'SCHEDULED'
```

**Stated assumption:** the brief defines urgent as "within 7 days of the current calendar date", so `upcomingRenewalsCount` counts `0 <= days <= 7` only. A renewal date already in the past is surfaced as its own `OVERDUE` badge rather than silently folded into the alert count. Flag this in the README so it reads as a decision, not an oversight.

### 4.3 Validation (`src/server/domain/schema.ts`, zod)

Rejects with `400` and `{ error, code }`:

- `serviceName`: trimmed, 1 to 60 chars
- `cost`: finite number, `> 0`, `<= 1_000_000`, at most 2 decimals, converted to cents via `Math.round(cost * 100)`
- `billingCycle`: enum `MONTHLY | YEARLY`
- `nextRenewalDate`: matches `YYYY-MM-DD` and is a real calendar date (rejects `2026-02-31`)
- status PATCH body: enum `ACTIVE | PAUSED`

Validation is server-side because the brief demands it. The form still marks fields `required` for UX, but that is a convenience, not the gate.

### 4.4 Metrics (`src/server/services/dashboard-service.ts`)

```
totalMonthlyBurnCents = sum(monthlyCostCents) over status === 'ACTIVE'
upcomingRenewalsCount = count(renewalState === 'RENEWING_SOON')
```

The `ACTIVE` filter here **is** the Vibe Check. Nothing is deleted; the aggregate simply stops including paused rows.

---

## 5. API

All responses share the error shape `{ error: string, code?: string }`.

| Method | Route | Body | Returns |
| --- | --- | --- | --- |
| `GET` | `/api/subscriptions` | none | `DashboardPayload` |
| `POST` | `/api/subscriptions` | `{ serviceName, cost, billingCycle, nextRenewalDate }` | `DashboardPayload` (201) |
| `PATCH` | `/api/subscriptions/[id]/status` | `{ status }` | `DashboardPayload` |

Every mutation returns the **whole recomputed payload**, not just the touched row. One round trip, metrics can never drift out of sync with the grid, and the client is left with no reason to recompute anything locally. `404` when the id is unknown.

---

## 6. File layout

```
quantify/
├─ .gitignore                  # .claude/, CLAUDE.md, node_modules, .env*, *.log
├─ README.md
├─ data/subscriptions.json
└─ src/
   ├─ app/
   │  ├─ layout.tsx
   │  ├─ globals.css
   │  ├─ page.tsx                                   # dashboard shell
   │  └─ api/subscriptions/
   │     ├─ route.ts                                # GET, POST
   │     └─ [id]/status/route.ts                    # PATCH
   ├─ components/
   │  ├─ metrics-row.tsx
   │  ├─ metric-card.tsx
   │  ├─ subscription-form.tsx
   │  ├─ subscription-table.tsx
   │  ├─ subscription-row.tsx
   │  └─ toggle-switch.tsx
   ├─ lib/
   │  └─ format.ts                                  # currency + date display only
   └─ server/
      ├─ domain/{types,schema,cost-engine,renewal-engine}.ts
      ├─ repository/subscription-repository.ts      # JSON store, serialized writes
      └─ services/dashboard-service.ts              # orchestration + metrics
```

Rule to keep the boundary honest: **`src/components/**` may import from `src/server/domain/types` and nothing else under `src/server/`.** If a component needs a number, the API already computed it.

The repository serializes writes through a single promise chain so two concurrent POSTs cannot read-modify-write over each other on the JSON file.

---

## 7. Frontend

`src/app/page.tsx` is a client component holding one piece of state: the `DashboardPayload` from the server. Initial load via `GET`, and both mutations swap in the payload they return.

- **Entry form** (`subscription-form.tsx`): text input for service name, `type="number"` with `step="0.01"` for cost, `<select>` for Monthly/Yearly, `<input type="date">` for the renewal date. The native date input renders the OS calendar picker, which satisfies "visual calendar date-picker" without pulling in a date library at minute 60. Submits JSON, surfaces the server's `error` string inline on `400`, clears on success.
- **Metrics row** (`metrics-row.tsx`): two prominent cards, Total Monthly Burn Rate and Upcoming Renewals Alert Count, both read straight off `payload.metrics`.
- **Subscription grid** (`subscription-table.tsx` + `subscription-row.tsx`): semantic `<table>`. Columns: Service, Cost, Cycle, Next Renewal, Status, Toggle. `RENEWING_SOON` rows get an amber left border, amber tint, and a "Renewing Soon" badge. `OVERDUE` gets red. `PAUSED` rows get `opacity-50` plus a line-through on the cost.
- **Toggle** (`toggle-switch.tsx`): flips the row to a pending greyed state immediately (optimistic, so it feels instant as the brief asks), fires the `PATCH`, then replaces state with the server payload. On failure it reverts and shows the error. Disabled while in flight so double-clicks cannot queue two writes.

Design pass: load the `frontend` skill before writing any of these components. Dark surface, one accent, generous spacing, no decoration that has to be explained.

---

## 8. Build order and commits

Each step ends in a commit. The commit log is part of the grade, so it has to read as a build log, not `wip` five times.

| # | Work | Commit message |
| --- | --- | --- |
| 1 | `create-next-app`, strict TS, Tailwind, `.gitignore`, seed JSON | `scaffold next app with typescript and tailwind` |
| 2 | `types.ts`, `schema.ts` | `add subscription domain types and input validation` |
| 3 | `cost-engine.ts`, `renewal-engine.ts` | `add cost normalization and renewal date engines` |
| 4 | `subscription-repository.ts` | `add json backed subscription repository` |
| 5 | `dashboard-service.ts` | `add dashboard service with burn rate and renewal metrics` |
| 6 | both route files | `add rest api for listing creating and toggling subscriptions` |
| 7 | layout, page shell, `format.ts`, metrics cards | `add dashboard shell with monthly burn and renewal metrics` |
| 8 | form | `add onboarding form for new subscriptions` |
| 9 | table, row, badges | `add subscription grid with renewing soon highlighting` |
| 10 | toggle | `add active paused toggle with server side burn rate exclusion` |
| 11 | README | `document architecture setup and design decisions` |

Timeline against the 09:30 to 11:00 window:

- 09:30 to 09:35 read the statement, confirm nothing here contradicts it
- 09:35 to 09:45 step 1
- 09:45 to 10:10 steps 2 to 5 (the whole server core, no UI yet)
- 10:10 to 10:20 step 6, verify with curl before touching React
- 10:20 to 10:50 steps 7 to 10
- 10:50 to 11:00 README, final manual pass, push, submit the link

Hard rule: **push after every commit.** Do not save the push for 10:58.

---

## 9. Manual verification checklist

Automated tests are out of scope for the window (and are not asked for). Verify by hand, in this order, before the README:

1. `POST` a monthly sub at 499 -> burn rate reads 499.
2. `POST` a yearly sub at 1200 -> burn rate goes up by 100, row shows the yearly cost.
3. `POST` with a renewal date 3 days out -> amber row, badge, alert count 1.
4. `POST` with a date 30 days out -> no badge, alert count unchanged.
5. Pause the 3-day sub -> row greys instantly, burn rate drops by exactly its monthly cost, alert count drops to 0, row is still on screen.
6. Reload -> paused state persisted, metrics still exclude it.
7. Resume it -> everything comes back.
8. `POST` cost `-5`, cost `abc`, empty name, date `2026-02-31` -> each rejected with a readable message, nothing written to the JSON file.

---

## 10. Viva prep

Expect to be asked, and have the one-line answer ready:

- **Where does the burn rate get calculated?** `dashboard-service.ts`, server side, on every request. The client only formats it.
- **Why cents?** Integer minor units so dividing annual by 12 and summing rows does not accumulate float error.
- **Why round per row instead of at the total?** So the visible row costs sum to the displayed total.
- **How does pause work?** A `PATCH` writes `status: 'PAUSED'`; the metrics aggregate filters on `ACTIVE`. The record is never removed, which is why resume is free.
- **Why UTC midnight for the date diff?** To get an exact integer day count that does not move with the time of day or the timezone.
- **Why one injected clock per request?** So every row in a response is evaluated against the same "current date" the brief asks for, and so the engine is testable.
- **Where is the frontend/backend boundary?** `src/server/` is the backend, reachable only through `src/app/api/*`. Components import types from it and nothing else.
- **What would you add with more time?** Mongo behind the same repository interface, Vitest on the two engines, edit and delete, multi-currency.

---

## 11. Assumptions to state in the README

- Single user, no auth. The brief says "a user's" subscriptions, not multi-tenant.
- Single currency (INR), formatted with `Intl.NumberFormat`. The stored value is currency-agnostic minor units.
- Renewal dates in the past are surfaced as `OVERDUE` and excluded from the 7-day alert count, per the brief's literal "within 7 days".
- Renewal dates are not auto-rolled forward after they pass. Out of scope, and the brief never asks for a billing cron.
- JSON file persistence, swappable for a real DB behind `SubscriptionRepository`.
