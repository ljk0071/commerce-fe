import { describe, expect, it } from "vitest";
import { uuidV4 } from "./uuid";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuidV4", () => {
  it("returns distinct v4 UUIDs", () => {
    const first = uuidV4();
    expect(first).toMatch(V4);
    expect(uuidV4()).not.toBe(first);
  });

  it("falls back to getRandomValues outside a secure context", () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      expect(uuidV4()).toMatch(V4);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });
});
