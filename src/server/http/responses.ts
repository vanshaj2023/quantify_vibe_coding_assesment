import { NextResponse } from "next/server";
import type { ApiErrorBody } from "@/server/domain/types";

export function errorResponse(
  status: number,
  error: string,
  code?: string,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(code ? { error, code } : { error }, { status });
}
