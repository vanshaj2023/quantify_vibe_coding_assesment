/**
 * Day counts are resolved against one business timezone rather than the host
 * clock, so "today" matches the user's calendar no matter where the server runs.
 */
export const APP_TIME_ZONE = process.env.APP_TIME_ZONE ?? "Asia/Kolkata";

export const MAX_COST_MAJOR_UNITS = 1_000_000;

export const MAX_SERVICE_NAME_LENGTH = 60;
