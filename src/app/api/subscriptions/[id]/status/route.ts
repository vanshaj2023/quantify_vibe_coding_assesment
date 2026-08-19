import { NextResponse } from "next/server";
import { firstIssueMessage, updateStatusSchema } from "@/server/domain/schema";
import { errorResponse } from "@/server/http/responses";
import {
  SubscriptionNotFoundError,
  setSubscriptionStatus,
} from "@/server/services/dashboard-service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;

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

  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      firstIssueMessage(parsed.error),
      "VALIDATION_FAILED",
    );
  }

  try {
    return NextResponse.json(
      await setSubscriptionStatus(id, parsed.data.status, new Date()),
    );
  } catch (error) {
    if (error instanceof SubscriptionNotFoundError) {
      return errorResponse(404, "Subscription not found.", "NOT_FOUND");
    }

    console.error("Failed to update subscription status", error);

    return errorResponse(
      500,
      "Could not update the subscription.",
      "SUBSCRIPTION_WRITE_FAILED",
    );
  }
}
