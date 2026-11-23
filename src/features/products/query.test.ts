import { describe, expect, it } from "vitest";
import type { UiPage } from "@/lib/paging";
import { parseProductQuery, productListHref } from "./query";

describe("parseProductQuery", () => {
  it("reads a full query", () => {
    expect(parseProductQuery({ category: "outer", q: "  코트 ", sort: "PRICE_ASC", page: "3" })).toEqual({
      category: "outer",
      q: "코트",
      sort: "PRICE_ASC",
      page: 3,
    });
  });

  it("falls back to defaults for malformed values", () => {
    expect(parseProductQuery({ category: "../x", q: "   ", sort: "CHEAPEST", page: "0" })).toEqual({
      category: undefined,
      q: undefined,
      sort: "NEWEST",
      page: 1,
    });
  });

  it("reads URLSearchParams the same way", () => {
    expect(parseProductQuery(new URLSearchParams("category=shoes&page=2")).page).toBe(2);
  });
});

describe("productListHref", () => {
  it("omits defaults and keeps the 1-based page", () => {
    expect(productListHref({ category: undefined, q: undefined, sort: "NEWEST" })).toBe("/");
    expect(productListHref({ category: "bag", q: "가죽", sort: "PRICE_DESC" }, 2 as UiPage)).toBe(
      "/?category=bag&q=%EA%B0%80%EC%A3%BD&sort=PRICE_DESC&page=2",
    );
  });
});
