import "server-only";
import { headers } from "next/headers";
import { backendCookies, keepBackendCookies } from "@/lib/session";
import { api, call, credentials, send, type BackendCookies, type FetchResult, type Session } from "./client";
import { ApiError } from "./errors";
import type { components } from "./schema";
import type { User } from "./types";

type AuthResponse = components["schemas"]["AuthResponse"];

/**
 * The cookies to log in or out with, with a CSRF token: the backend checks it on login too. A browser with no
 * XSRF-TOKEN yet gets one the way the contract says, from any API answer, so this makes a GET first and keeps the
 * token it brings.
 */
async function withXsrfToken(held: BackendCookies): Promise<BackendCookies> {
  if (held.xsrfToken !== undefined) return held;
  const { response } = await send(api.GET("/api/v1/categories"));
  return keepBackendCookies(response, held);
}

/**
 * Runs a login (password, signup or social), then keeps the cookies of the new session: the backend answers
 * with a new session id and a new CSRF token, and the old ones stop working.
 */
async function startSession(logIn: (headers: Record<string, string>) => Promise<FetchResult<AuthResponse>>): Promise<Session> {
  const held = await withXsrfToken(await backendCookies());
  const { response } = await send(logIn(credentials(held)));
  const { sessionId, xsrfToken } = await keepBackendCookies(response, held);
  if (sessionId === undefined) throw new Error("The backend accepted the login but set no SESSION cookie.");
  return { sessionId, xsrfToken };
}

export function login(body: components["schemas"]["LoginRequest"]): Promise<Session> {
  return startSession(async (headers) => api.POST("/api/v1/auth/login", { headers: { ...headers, ...(await visitorAddress()) }, body }));
}

/**
 * The visitor's address, for the backend's per-IP limits on mail and failed logins. Cloudflare sets CF-Connecting-IP on what reaches the
 * Worker and refuses a request that brings its own, but gives the Worker's own calls an address shared by all Workers.
 * Not there when this runs locally, and then the backend counts this server.
 */
async function visitorAddress(): Promise<Record<string, string>> {
  const address = (await headers()).get("cf-connecting-ip");
  return address === null ? {} : { "X-Forwarded-For": address };
}

/** The email a mailed token was sent to, without using the token. Undefined when the link no longer works. */
async function mailedTo(answer: Promise<FetchResult<components["schemas"]["EmailTokenResponse"]>>): Promise<string | undefined> {
  try {
    return (await call(answer)).email;
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return undefined;
    throw error;
  }
}

export function signupTokenEmail(token: string): Promise<string | undefined> {
  return mailedTo(api.POST("/api/v1/auth/signup/token", { body: { token } }));
}

export function passwordResetTokenEmail(token: string): Promise<string | undefined> {
  return mailedTo(api.POST("/api/v1/auth/password-reset/token", { body: { token } }));
}

/** Mails a sign-up link to the address. Accepted whether or not the address is registered: only the mail says which. */
export async function requestSignupEmail(body: components["schemas"]["SignupEmailRequest"]): Promise<void> {
  const held = await withXsrfToken(await backendCookies());
  await send(api.POST("/api/v1/auth/signup/email", { headers: { ...credentials(held), ...(await visitorAddress()) }, body }));
}

/** Signs up with the token of the mailed link; the account's email is the address the link was sent to. */
export function signup(body: components["schemas"]["SignupRequest"]): Promise<Session> {
  return startSession((headers) => api.POST("/api/v1/auth/signup", { headers, body }));
}

/** Trades the single-use code from the social login callback for a session, like login does. */
export function exchangeOAuthCode(body: components["schemas"]["OAuthTokenRequest"]): Promise<Session> {
  return startSession((headers) => api.POST("/api/v1/auth/oauth/token", { headers, body }));
}

/** Mails a password reset link to the address. Accepted whether or not the address is registered, like requestSignupEmail. */
export async function requestPasswordResetEmail(body: components["schemas"]["PasswordResetEmailRequest"]): Promise<void> {
  const held = await withXsrfToken(await backendCookies());
  await send(api.POST("/api/v1/auth/password-reset/email", { headers: { ...credentials(held), ...(await visitorAddress()) }, body }));
}

/** Changes the password with the token of the mailed link. The backend ends all of the user's sessions and starts none. */
export async function resetPassword(body: components["schemas"]["PasswordResetRequest"]): Promise<void> {
  const held = await withXsrfToken(await backendCookies());
  await send(api.POST("/api/v1/auth/password-reset", { headers: credentials(held), body }));
}

/** Ends the backend session; its answer deletes SESSION and XSRF-TOKEN here. 204 even without a live session. */
export async function logout(): Promise<void> {
  const held = await withXsrfToken(await backendCookies());
  const { response } = await send(api.POST("/api/v1/auth/logout", { headers: credentials(held) }));
  await keepBackendCookies(response, held);
}

export function getMe(session: Session): Promise<User> {
  return call(api.GET("/api/v1/me", { headers: credentials(session) }));
}
