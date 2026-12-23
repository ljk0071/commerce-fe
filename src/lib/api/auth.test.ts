import { expect, it, vi } from "vitest";
import { login, requestPasswordResetEmail, requestSignupEmail } from "./auth";

const incoming = vi.hoisted(() => ({ headers: new Headers() }));
// The API client takes fetch when it is made, so this has to be in place before the import.
const sent = vi.hoisted(() => {
  const requests: Request[] = [];
  globalThis.fetch = async (request) => {
    requests.push(request as Request);
    return new Response(null, { status: 202 });
  };
  return requests;
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => incoming.headers,
  cookies: async () => ({ get: (name: string) => (name === "XSRF-TOKEN" ? { value: "xsrf" } : undefined), set: () => {} }),
}));

it("tells the backend the visitor's address Cloudflare gives when it asks for mail or logs in, and none without Cloudflare", async () => {
  incoming.headers = new Headers({ "CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "198.51.100.1" });
  await requestSignupEmail({ email: "a@example.com" });
  await requestPasswordResetEmail({ email: "a@example.com" });
  // This stand-in backend starts no session.
  await expect(login({ email: "a@example.com", password: "password123" })).rejects.toThrow("no SESSION cookie");
  incoming.headers = new Headers({ "X-Forwarded-For": "198.51.100.1" });
  await requestSignupEmail({ email: "a@example.com" });

  expect(sent.map((request) => request.headers.get("X-Forwarded-For"))).toEqual(["203.0.113.7", "203.0.113.7", "203.0.113.7", null]);
});
