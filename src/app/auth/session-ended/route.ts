import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getMe } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import { safeLoginHref, safeNextPath } from "@/lib/safe-next";
import { forgetSession, getSession } from "@/lib/session";

/**
 * Where a page that met a session the backend no longer accepts sends the browser (a page cannot delete cookies).
 * Any site can link here, so it deletes the cookies only after the backend confirms the session is over: a link
 * cannot log anyone out.
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const session = await getSession();
  if (session) {
    try {
      await getMe(session);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === "UNAUTHORIZED") await forgetSession();
    }
  }
  redirect(safeLoginHref(next));
}
