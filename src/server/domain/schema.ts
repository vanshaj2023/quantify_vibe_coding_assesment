import { z } from "zod";
import { MAX_COST_MAJOR_UNITS, MAX_SERVICE_NAME_LENGTH } from "@/server/config";
import { isCalendarDate } from "./renewal-engine";

const costSchema = z
  .preprocess(
    (value) => (typeof value === "string" ? Number(value.trim()) : value),
    z.number({ error: "Cost must be a number greater than zero." }),
  )
  .refine(Number.isFinite, "Cost must be a number greater than zero.")
  .refine((value) => value > 0, "Cost must be greater than zero.")
  .refine(
    (value) => value <= MAX_COST_MAJOR_UNITS,
    `Cost must not exceed ${MAX_COST_MAJOR_UNITS.toLocaleString("en-IN")}.`,
  )
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9,
    "Cost supports at most two decimal places.",
  );

export const createSubscriptionSchema = z.object({
  serviceName: z
    .string({ error: "Service name is required." })
    .trim()
    .min(1, "Service name is required.")
    .max(
      MAX_SERVICE_NAME_LENGTH,
      `Service name must be ${MAX_SERVICE_NAME_LENGTH} characters or fewer.`,
    ),
  cost: costSchema,
  billingCycle: z.enum(["MONTHLY", "YEARLY"], {
    error: "Billing cycle must be either MONTHLY or YEARLY.",
  }),
  nextRenewalDate: z
    .string({ error: "Renewal date is required." })
    .refine(
      isCalendarDate,
      "Renewal date must be a real date in YYYY-MM-DD format.",
    ),
});

export const updateStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"], {
    error: "Status must be either ACTIVE or PAUSED.",
  }),
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

export function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request payload.";
}
