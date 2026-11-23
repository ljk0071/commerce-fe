import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { safeLoginHref } from "@/lib/safe-next";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function startSession(token: string, expiresInSeconds: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: expiresInSeconds,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Runs fn with the session token. No session, or a token the backend rejects, sends the user to login and back to returnTo. */
export async function withSession<T>(returnTo: string, fn: (token: string) => Promise<T>): Promise<T> {
  const token = await getSessionToken();
  if (!token) redirect(safeLoginHref(returnTo));
  try {
    return await fn(token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHORIZED") redirect(safeLoginHref(returnTo));
    throw error;
  }
}
