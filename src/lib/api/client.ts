import "server-only";
import createClient from "openapi-fetch";
import { SESSION_COOKIE, XSRF_COOKIE } from "@/lib/session-cookie";
import { ApiError, parseProblem, unreachableBackend } from "./errors";
import type { paths } from "./schema";

export const api = createClient<paths>({
  baseUrl: process.env.API_BASE_URL ?? "http://localhost:8080",
  cache: "no-store",
});

export type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/** Awaits an openapi-fetch call and returns it when the backend answered 2xx, or throws ApiError. A 204 has no data. */
export async function send<T>(request: Promise<FetchResult<T>>): Promise<FetchResult<T>> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw unreachableBackend();
  }
  if (!result.response.ok) throw parseProblem(result.response.status, result.error);
  return result;
}

/** Awaits an openapi-fetch call and returns its data, or throws ApiError. */
export async function call<T>(request: Promise<FetchResult<T>>): Promise<T> {
  const result = await send(request);
  if (result.data === undefined) throw parseProblem(result.response.status, result.error);
  return result.data;
}

/** The backend's cookies a browser holds: the session id (SESSION) and the CSRF token (XSRF-TOKEN). */
export interface BackendCookies {
  sessionId?: string;
  xsrfToken?: string;
}

/** The backend cookies of a logged-in browser. */
export type Session = BackendCookies & { sessionId: string };

/**
 * What a browser holding these cookies sends the backend: the cookies, and the CSRF token copied into
 * X-XSRF-TOKEN, which the backend checks on POST, PUT, PATCH and DELETE (a GET ignores it). Copying the token is
 * what a page of the shop's own origin would do, so only code that the shop's own pages call may send an unsafe
 * request with it: a Server Action (Next.js refuses one whose Origin is another site), or a route handler that has
 * its own check (the OAuth binding, Toss's payment key).
 */
export function credentials({ sessionId, xsrfToken }: BackendCookies): Record<string, string> {
  const cookies = [
    ...(sessionId === undefined ? [] : [`${SESSION_COOKIE}=${sessionId}`]),
    ...(xsrfToken === undefined ? [] : [`${XSRF_COOKIE}=${xsrfToken}`]),
  ];
  return {
    ...(cookies.length > 0 && { Cookie: cookies.join("; ") }),
    ...(xsrfToken !== undefined && { "X-XSRF-TOKEN": xsrfToken }),
  };
}
