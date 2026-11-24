import { describe, expect, it } from "vitest";
import { uuidV4, uuidV5 } from "./uuid";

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

describe("uuidV5", () => {
  it("matches the RFC 9562 name-based UUID that Python's uuid.uuid5 gives", async () => {
    expect(await uuidV5("www.example.com", "6ba7b810-9dad-11d1-80b4-00c04fd430c8")).toBe("2ed6657d-e927-568b-95e1-2665a8aea6a2");
    expect(await uuidV5("tgen_20261124abc", "888b1c86-e6cf-46b7-90b5-8e9dfb5ece73")).toBe("58a4cf6e-cbd0-5c39-ab32-5fd83ca0f724");
  });
});
