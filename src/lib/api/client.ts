import "server-only";
import createClient from "openapi-fetch";
import { ApiError, parseProblem, unreachableBackend } from "./errors";
import type { paths } from "./schema";

export const api = createClient<paths>({
  baseUrl: process.env.API_BASE_URL ?? "http://localhost:8080",
  cache: "no-store",
});

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/** Awaits an openapi-fetch call and returns its data, or throws ApiError. */
export async function call<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw unreachableBackend();
  }
  if (!result.response.ok || result.data === undefined) {
    throw parseProblem(result.response.status, result.error);
  }
  return result.data;
}

export function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}
