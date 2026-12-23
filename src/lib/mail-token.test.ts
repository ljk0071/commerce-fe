import { describe, expect, it } from "vitest";
import { mailToken } from "./mail-token";

describe("mailToken", () => {
  it("reads one token, and takes none, an empty one, a repeated one or one over 100 characters as no token", () => {
    expect(mailToken("a".repeat(100))).toBe("a".repeat(100));
    for (const raw of [undefined, "", ["a", "b"], "a".repeat(101)]) expect(mailToken(raw)).toBeUndefined();
  });
});
