import "server-only";
import { backendCookies, keepBackendCookies } from "@/lib/session";
import { api, call, credentials, send, type BackendCookies, type FetchResult, type Session } from "./client";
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
  return startSession((headers) => api.POST("/api/v1/auth/login", { headers, body }));
}

/** Mails a sign-up link to the address. Accepted whether or not the address is registered: only the mail says which. */
export async function requestSignupEmail(body: components["schemas"]["SignupEmailRequest"]): Promise<void> {
  const held = await withXsrfToken(await backendCookies());
  await send(api.POST("/api/v1/auth/signup/email", { headers: credentials(held), body }));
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
  await send(api.POST("/api/v1/auth/password-reset/email", { headers: credentials(held), body }));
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
