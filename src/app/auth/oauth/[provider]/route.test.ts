import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

const start = (provider: string, query = "") =>
  GET(new NextRequest(`http://localhost:3000/auth/oauth/${provider}${query}`), { params: Promise.resolve({ provider }) });

describe("GET /auth/oauth/[provider]", () => {
  it("remembers next in an httpOnly cookie for 10 minutes and sends the browser to the backend's authorization path", async () => {
    const response = await start("naver", "?next=%2Forders%3Fpage%3D2");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/oauth2/authorization/naver");
    expect(response.headers.get("set-cookie")).toMatch(/^oauth_next=%2Forders%3Fpage%3D2; Path=\/auth\/oauth; Expires=[^;]+; Max-Age=600; HttpOnly; SameSite=lax$/);
  });

  it("stores / for a next that could leave the site", async () => {
    const response = await start("apple", "?next=%2F%2Fevil.example%2Fsteal");

    expect(response.headers.get("set-cookie")).toMatch(/^oauth_next=%2F;/);
  });

  it("answers an unknown provider with 404 and sets no cookie", async () => {
    const response = await start("kakao", "?next=%2Fcart");

    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
