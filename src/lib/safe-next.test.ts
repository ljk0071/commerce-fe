import { describe, expect, it } from "vitest";
import { safeLoginHref, safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it.each([
    ["/cart", "/cart"],
    ["/orders/12?from=list#top", "/orders/12?from=list#top"],
    ["/products/3/../../checkout", "/checkout"],
  ])("keeps the same-origin path %s", (raw, expected) => {
    expect(safeNextPath(raw)).toBe(expected);
  });

  it.each([
    "https://evil.example/",
    "//evil.example/path",
    "/\\evil.example",
    "javascript:alert(1)",
    "cart",
    "",
    undefined,
    ["/cart"],
  ])("falls back to / for %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/");
  });

  it("builds a login link that carries the return path", () => {
    expect(safeLoginHref("/products/7")).toBe("/login?next=%2Fproducts%2F7");
  });
});
