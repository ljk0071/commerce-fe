/**
 * The backend's cookies, which this origin keeps for the browser under the same names: the session id and the
 * CSRF token. proxy.ts reads only whether SESSION is there; lib/session.ts reads and stores both.
 */
export const SESSION_COOKIE = "SESSION";
export const XSRF_COOKIE = "XSRF-TOKEN";
