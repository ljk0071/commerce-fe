// @ts-expect-error: the build writes this file, and it has no types.
import openNext from "./.open-next/worker.js";

/**
 * The Worker's entry. OpenNext's proxy for next.config.ts's rewrites follows redirects itself, which breaks social login:
 * the browser must get the backend's 302s and cookies. So the login paths go to the backend here, and the rest to Next.
 */
const worker = {
  async fetch(request: Request, env: { API_BASE_URL: string }, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (!/^\/(login\/)?oauth2\//.test(url.pathname)) return openNext.fetch(request, env, ctx);
    const headers = new Headers(request.headers);
    // The backend builds redirect_uri from these, so a client cannot choose them.
    headers.set("X-Forwarded-Host", url.host);
    headers.set("X-Forwarded-Proto", url.protocol.slice(0, -1));
    headers.delete("Forwarded");
    return fetch(new URL(url.pathname + url.search, env.API_BASE_URL), {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    });
  },
};

export default worker;
