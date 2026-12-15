import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  OAUTH_BINDING_COOKIE,
  OAUTH_BINDING_PATH,
  OAUTH_NEXT_COOKIE,
  OAUTH_NEXT_PATH,
  parseOAuthError,
  type OAuthErrorCode,
} from "@/features/auth/oauth";
import { exchangeOAuthCode } from "@/lib/api/auth";
import type { Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { safeNextPath } from "@/lib/safe-next";
import { completePendingAdd } from "@/lib/pending-add";

/** Where the backend's success and failure handlers send the browser: ?code= signs in, ?error= goes back to login. */
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const next = safeNextPath(jar.get(OAUTH_NEXT_COOKIE)?.value);
  const binding = jar.get(OAUTH_BINDING_COOKIE)?.value;
  jar.delete({ name: OAUTH_NEXT_COOKIE, path: OAUTH_NEXT_PATH });
  jar.delete({ name: OAUTH_BINDING_COOKIE, path: OAUTH_BINDING_PATH });
  const result = await signIn(request.nextUrl.searchParams, binding);
  if ("error" in result) redirect(`/login?${new URLSearchParams(next === "/" ? { error: result.error } : { error: result.error, next })}`);
  // A cart add pressed before login is made now, as after a password login.
  redirect(safeNextPath(await completePendingAdd(result.session, next)));
}

/**
 * Trades the single-use code for a session, whose cookies are kept like password login keeps them. Returns the
 * session, or why it could not. This GET sends an unsafe request on the browser's behalf; the binding is what proves
 * this browser started the flow.
 */
async function signIn(params: URLSearchParams, binding: string | undefined): Promise<{ session: Session } | { error: OAuthErrorCode }> {
  const code = params.get("code");
  if (params.has("error") || !code) return { error: parseOAuthError(params.get("error")) ?? "OAUTH_FAILED" };
  // No binding: this browser did not start the flow (a code planted by someone else), or started it over 10 minutes ago.
  if (!binding) return { error: "OAUTH_FAILED" };
  try {
    return { session: await exchangeOAuthCode({ code, binding }) };
  } catch (error) {
    // OAUTH_CODE_INVALID (reused, older than 60 seconds, or issued for another binding), an unreachable backend, or any other refusal.
    if (error instanceof ApiError) return { error: "OAUTH_FAILED" };
    throw error;
  }
}
