import { NextResponse } from "next/server";
import {
  createSubscriptionSchema,
  firstIssueMessage,
} from "@/server/domain/schema";
import { errorResponse } from "@/server/http/responses";
import {
  createSubscription,
  getDashboard,
} from "@/server/services/dashboard-service";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    return NextResponse.json(await getDashboard(new Date()));
  } catch (error) {
    console.error("Failed to load dashboard", error);

    return errorResponse(
      500,
      "Could not load subscriptions.",
      "DASHBOARD_READ_FAILED",
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse(
      400,
      "Request body must be valid JSON.",
      "INVALID_JSON",
    );
  }

  const parsed = createSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      firstIssueMessage(parsed.error),
      "VALIDATION_FAILED",
    );
  }

  try {
    const payload = await createSubscription(parsed.data, new Date());

    return NextResponse.json(payload, { status: 201 });
  } catch (error) {
    console.error("Failed to create subscription", error);

    return errorResponse(
      500,
      "Could not save the subscription.",
      "SUBSCRIPTION_WRITE_FAILED",
    );
  }
}
