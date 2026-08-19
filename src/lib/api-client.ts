import type {
  BillingCycle,
  DashboardPayload,
  SubscriptionStatus,
} from "@/server/domain/types";

const ENDPOINT = "/api/subscriptions";

export interface CreateSubscriptionRequest {
  serviceName: string;
  cost: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
}

export class ApiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function extractErrorMessage(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as { error: unknown }).error === "string"
  ) {
    return (body as { error: string }).error;
  }

  return "Something went wrong. Please try again.";
}

async function readPayload(response: Response): Promise<DashboardPayload> {
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiRequestError(extractErrorMessage(body));
  }

  return body as DashboardPayload;
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  return readPayload(await fetch(ENDPOINT, { cache: "no-store" }));
}

export async function createSubscription(
  input: CreateSubscriptionRequest,
): Promise<DashboardPayload> {
  return readPayload(
    await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function updateSubscriptionStatus(
  id: string,
  status: SubscriptionStatus,
): Promise<DashboardPayload> {
  return readPayload(
    await fetch(`${ENDPOINT}/${id}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    }),
  );
}
