import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { OAUTH_NEXT_COOKIE, OAUTH_NEXT_PATH, parseOAuthError, type OAuthErrorCode } from "@/features/auth/oauth";
import { exchangeOAuthCode } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import { safeNextPath } from "@/lib/safe-next";
import { startSession } from "@/lib/session";

/** Where the backend's success and failure handlers send the browser: ?code= signs in, ?error= goes back to login. */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const next = safeNextPath(jar.get(OAUTH_NEXT_COOKIE)?.value);
  jar.delete({ name: OAUTH_NEXT_COOKIE, path: OAUTH_NEXT_PATH });
  const error = await signIn(request.nextUrl.searchParams);
  redirect(error ? `/login?${new URLSearchParams(next === "/" ? { error } : { error, next })}` : next);
}

/** Trades the single-use code for a session cookie, set like password login sets it. Returns why it could not. */
async function signIn(params: URLSearchParams): Promise<OAuthErrorCode | undefined> {
  const code = params.get("code");
  if (params.has("error") || !code) return parseOAuthError(params.get("error")) ?? "OAUTH_FAILED";
  try {
    const auth = await exchangeOAuthCode(code);
    await startSession(auth.accessToken, auth.expiresIn);
    return undefined;
  } catch (error) {
    // OAUTH_CODE_INVALID (reused or older than 60 seconds), an unreachable backend, or any other refusal.
    if (error instanceof ApiError) return "OAUTH_FAILED";
    throw error;
  }
}
