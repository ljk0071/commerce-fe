import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { BackendCookies, Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { safeLoginHref, sessionEndedHref } from "@/lib/safe-next";
import { SESSION_COOKIE, XSRF_COOKIE } from "@/lib/session-cookie";

/*
 * The browser never calls the backend; this server does, on its behalf. So the backend's cookies (the session
 * id and the CSRF token) live on this origin under the backend's names and attributes: each backend call sends
 * them as the browser would (credentials() in lib/api/client.ts), and the Set-Cookie of login, signup and logout
 * is stored back here (keepBackendCookies).
 */

/**
 * The backend's cookies as this browser sent them. A cookie that a Server Action just deleted reads as an empty
 * value while Next.js renders the page again for that action's answer, so an empty one counts as none.
 */
export async function backendCookies(): Promise<BackendCookies> {
  const jar = await cookies();
  return { sessionId: jar.get(SESSION_COOKIE)?.value || undefined, xsrfToken: jar.get(XSRF_COOKIE)?.value || undefined };
}

/** The browser's backend session, or undefined when it holds none. Holding one does not mean the backend still accepts it. */
export async function getSession(): Promise<Session | undefined> {
  const { sessionId, xsrfToken } = await backendCookies();
  return sessionId === undefined ? undefined : { sessionId, xsrfToken };
}

/**
 * Stores the backend's Set-Cookie on this origin with the backend's attributes, as a browser talking to the
 * backend would. Returns what the browser holds afterwards, for later calls in the same action (the cookie store
 * does not read back what it was just given). Only a Server Action or a route handler may call it: a page cannot
 * set cookies.
 */
export async function keepBackendCookies(response: Response, held: BackendCookies): Promise<BackendCookies> {
  const jar = await cookies();
  const now = { ...held };
  // NextResponse parses Set-Cookie into the same objects cookies().set takes. When a name comes twice (Spring
  // deletes the old CSRF token, then sets the new one), the last one wins, as in a browser.
  for (const cookie of new NextResponse(null, { headers: response.headers }).cookies.getAll()) {
    jar.set(cookie);
    // Spring deletes SESSION with Max-Age=0 and XSRF-TOKEN with an Expires in 1970, both with an empty value.
    const deleted = cookie.value === "" || cookie.maxAge === 0 || (cookie.expires !== undefined && new Date(cookie.expires).getTime() <= Date.now());
    const value = deleted ? undefined : cookie.value;
    if (cookie.name === SESSION_COOKIE) now.sessionId = value;
    if (cookie.name === XSRF_COOKIE) now.xsrfToken = value;
  }
  return now;
}

/** Deletes the backend's cookies here, for a logout the backend could not be told about. Its session then times out unused. */
export async function forgetSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(XSRF_COOKIE);
}

/**
 * Where to send a browser whose session the backend no longer accepts. Its SESSION cookie must go first: the header
 * and proxy.ts read the cookie as "logged in", so left in place it would show 로그아웃 and loop every page through
 * login. A Server Action or a route handler deletes it here; a page cannot, so it goes through /auth/session-ended.
 */
export async function loginAfterSessionEnded(returnTo: string): Promise<string> {
  try {
    await forgetSession();
  } catch {
    return sessionEndedHref(returnTo);
  }
  return safeLoginHref(returnTo);
}

/** Runs fn with the session. No session, or one the backend no longer accepts, sends the user to login and back to returnTo. */
export async function withSession<T>(returnTo: string, fn: (session: Session) => Promise<T>): Promise<T> {
  const session = await getSession();
  if (!session) redirect(safeLoginHref(returnTo));
  try {
    return await fn(session);
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHORIZED") redirect(await loginAfterSessionEnded(returnTo));
    throw error;
  }
}
