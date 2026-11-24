import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

const start = (provider: string, query = "") =>
  GET(new NextRequest(`http://localhost:3000/auth/oauth/${provider}${query}`), { params: Promise.resolve({ provider }) });

const bindingOf = (response: Response) => new URL(response.headers.get("location")!, "http://localhost:3000").searchParams.get("binding");

describe("GET /auth/oauth/[provider]", () => {
  it("remembers next and a binding in httpOnly cookies for 10 minutes and sends the binding to the backend's authorization path", async () => {
    const response = await start("naver", "?next=%2Forders%3Fpage%3D2");
    const binding = bindingOf(response);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toMatch(/^\/oauth2\/authorization\/naver\?binding=[A-Za-z0-9_-]{43}$/);
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringMatching(/^oauth_next=%2Forders%3Fpage%3D2; Path=\/auth\/oauth; Expires=[^;]+; Max-Age=600; HttpOnly; SameSite=lax$/),
      expect.stringMatching(new RegExp(`^oauth_binding=${binding}; Path=/; Expires=[^;]+; Max-Age=600; HttpOnly; SameSite=lax$`)),
    ]);
  });

  it("makes a new binding for every start", async () => {
    const [first, second] = await Promise.all([start("google"), start("google")]);

    expect(bindingOf(first)).not.toBe(bindingOf(second));
  });

  it("stores / for a next that could leave the site", async () => {
    const response = await start("apple", "?next=%2F%2Fevil.example%2Fsteal");

    expect(response.headers.getSetCookie()[0]).toMatch(/^oauth_next=%2F;/);
  });

  it("answers an unknown provider with 404 and sets no cookie", async () => {
    const response = await start("kakao", "?next=%2Fcart");

    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
