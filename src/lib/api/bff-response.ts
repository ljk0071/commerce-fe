import "server-only";
import { ApiError } from "./errors";

/** Turns an error from src/lib/api into the JSON a /bff route answers with. */
export function bffError(error: unknown): Response {
  const apiError =
    error instanceof ApiError ? error : new ApiError(500, "INTERNAL_ERROR", "목록을 불러오지 못했습니다.");
  return Response.json(
    { code: apiError.code, detail: apiError.message },
    { status: apiError.status, headers: { "Cache-Control": "no-store" } },
  );
}
