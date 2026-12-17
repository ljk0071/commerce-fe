/**
 * Whether a cookie this server sets gets Secure. Always in production, except on a plain localhost: WebKit before
 * macOS 27 (and on Linux) drops Secure cookies on http://localhost, where the e2e runs the production build.
 * An unknown host gets Secure.
 */
export function secureCookie(host: string | null): boolean {
  return process.env.NODE_ENV === "production" && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
}
