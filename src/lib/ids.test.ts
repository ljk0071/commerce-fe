import { describe, expect, it } from "vitest";
import { parseCount, parseId } from "./ids";

describe("parseId", () => {
  it("accepts a UUID and lowercases it", () => {
    expect(parseId("019B2D6E-7C11-7A3F-9E51-3C0E8D2B4F61")).toBe("019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f61");
  });

  it.each([["7"], [""], ["019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f6"], ["019b2d6e7c117a3f9e513c0e8d2b4f61"], [" 019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f61"], [null], [7]])(
    "rejects %j",
    (raw) => {
      expect(parseId(raw)).toBeNull();
    },
  );
});

describe("parseCount", () => {
  it("accepts a positive integer", () => {
    expect(parseCount("3")).toBe(3);
  });

  it.each([["0"], ["-1"], ["1.5"], ["03"], [""], [null], ["99999999999999999"]])("rejects %j", (raw) => {
    expect(parseCount(raw)).toBeNull();
  });
});
