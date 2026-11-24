import { NextResponse, type NextRequest } from "next/server";
import { isOAuthProvider, OAUTH_NEXT_COOKIE, OAUTH_NEXT_PATH } from "@/features/auth/oauth";
import { safeNextPath } from "@/lib/safe-next";

/** Starts social login: remembers where to return, then sends the browser to Spring's oauth2Login through the /oauth2 rewrite. */
export async function GET(request: NextRequest, ctx: RouteContext<"/auth/oauth/[provider]">) {
  const { provider } = await ctx.params;
  if (!isOAuthProvider(provider)) return new Response("Not Found", { status: 404 });
  const response = new NextResponse(null, { status: 302, headers: { Location: `/oauth2/authorization/${provider}` } });
  response.cookies.set(OAUTH_NEXT_COOKIE, safeNextPath(request.nextUrl.searchParams.get("next")), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_NEXT_PATH,
    maxAge: 600,
  });
  return response;
}
