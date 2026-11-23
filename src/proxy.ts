import { NextResponse, type NextRequest } from "next/server";
import { safeLoginHref } from "@/lib/safe-next";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(safeLoginHref(`${pathname}${search}`), request.url));
}

export const config = {
  matcher: ["/cart", "/checkout", "/orders/:path*"],
};
