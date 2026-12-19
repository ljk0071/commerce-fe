const ORIGIN = "http://same-origin.invalid";

/** Returns raw as a same-origin path ("/cart?x=1"), or "/" when it could leave the site. */
export function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  let url: URL;
  try {
    url = new URL(raw, ORIGIN);
  } catch {
    return "/";
  }
  if (url.origin !== ORIGIN) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function safeLoginHref(next: string): string {
  return `/login?${new URLSearchParams({ next: safeNextPath(next) })}`;
}

/** Login by way of /auth/session-ended, which first deletes a session cookie the backend no longer accepts. */
export function sessionEndedHref(next: string): string {
  return `/auth/session-ended?${new URLSearchParams({ next: safeNextPath(next) })}`;
}
