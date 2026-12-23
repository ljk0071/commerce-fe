import { expect, it } from "vitest";
import { formatDateTime } from "./format";

it.each([
  ["2026-12-23T18:20:59Z", "2026. 12. 24. 오전 3:20"],
  ["2026-12-31T15:00:00Z", "2027. 1. 1. 오전 12:00"],
  ["2026-07-01T03:05:00Z", "2026. 7. 1. 오후 12:05"],
  ["2026-07-01T14:59:00Z", "2026. 7. 1. 오후 11:59"],
])("writes %s in Seoul time as %s", (iso, text) => {
  expect(formatDateTime(iso)).toBe(text);
});
