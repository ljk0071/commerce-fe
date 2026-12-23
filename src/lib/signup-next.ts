import "server-only";
import { cookies, headers } from "next/headers";
import { safeNextPath } from "@/lib/safe-next";
import { secureCookie } from "@/lib/secure-cookie";

/**
 * Where a signup was going, kept while the shopper is away in their mail: the mailed link holds only its token. A
 * link opened in another browser finds no cookie, and that signup ends on the front page.
 */
const COOKIE = "signup_next";
const PATH = "/signup";
/** As long as the mailed link works. */
const MAX_AGE_SECONDS = 10 * 60;

export async function rememberSignupNext(next: string): Promise<void> {
  (await cookies()).set(COOKIE, safeNextPath(next), {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie((await headers()).get("host")),
    path: PATH,
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function signupNext(): Promise<string> {
  return safeNextPath((await cookies()).get(COOKIE)?.value);
}

export async function forgetSignupNext(): Promise<void> {
  (await cookies()).delete({ name: COOKIE, path: PATH });
}
