import { afterEach, describe, expect, it, vi } from "vitest";
import { secureCookie } from "./secure-cookie";

describe("secureCookie", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["commerce.cheotmadi.app", "localhost.evil.example", "192.168.0.10:3000", "", null])("is Secure in production on %j", (host) => {
    vi.stubEnv("NODE_ENV", "production");
    expect(secureCookie(host)).toBe(true);
  });

  it.each(["localhost", "localhost:3100", "127.0.0.1:3000", "[::1]:3000"])("is not Secure in production on %s", (host) => {
    vi.stubEnv("NODE_ENV", "production");
    expect(secureCookie(host)).toBe(false);
  });

  it("is not Secure in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(secureCookie("commerce.cheotmadi.app")).toBe(false);
  });
});
