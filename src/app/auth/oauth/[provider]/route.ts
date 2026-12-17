import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isOAuthProvider, OAUTH_BINDING_COOKIE, OAUTH_BINDING_PATH, OAUTH_NEXT_COOKIE, OAUTH_NEXT_PATH } from "@/features/auth/oauth";
import { safeNextPath } from "@/lib/safe-next";
import { secureCookie } from "@/lib/secure-cookie";

/**
 * Starts social login: remembers where to return and a random binding, then sends the browser to Spring's oauth2Login
 * through the /oauth2 rewrite. The backend ties the code it issues to the binding, and the callback sends the cookie's copy back.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/auth/oauth/[provider]">) {
  const { provider } = await ctx.params;
  if (!isOAuthProvider(provider)) return new Response("Not Found", { status: 404 });
  const binding = randomBytes(32).toString("base64url");
  const response = new NextResponse(null, {
    status: 302,
    headers: { Location: `/oauth2/authorization/${provider}?${new URLSearchParams({ binding })}` },
  });
  const cookie = { httpOnly: true, sameSite: "lax", secure: secureCookie(request.headers.get("host")), maxAge: 600 } as const;
  response.cookies.set(OAUTH_NEXT_COOKIE, safeNextPath(request.nextUrl.searchParams.get("next")), { ...cookie, path: OAUTH_NEXT_PATH });
  response.cookies.set(OAUTH_BINDING_COOKIE, binding, { ...cookie, path: OAUTH_BINDING_PATH });
  return response;
}
