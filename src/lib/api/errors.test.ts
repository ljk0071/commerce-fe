import { describe, expect, it } from "vitest";
import { ApiError, parseProblem } from "./errors";

describe("parseProblem", () => {
  it("keeps the code, detail and field errors of a Problem body", () => {
    const error = parseProblem(400, {
      type: "about:blank",
      title: "Bad Request",
      status: 400,
      code: "VALIDATION_FAILED",
      detail: "입력값을 확인해 주세요.",
      errors: [{ field: "shippingAddress.phone", message: "휴대폰 번호 형식이 아닙니다." }, { field: 1 }],
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.message).toBe("입력값을 확인해 주세요.");
    expect(error.fieldErrors).toEqual([{ field: "shippingAddress.phone", message: "휴대폰 번호 형식이 아닙니다." }]);
  });

  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [405, "UNSUPPORTED_REQUEST"],
    [409, "CONFLICT"],
    [429, "TOO_MANY_REQUESTS"],
    [502, "INTERNAL_ERROR"],
  ] as const)("derives a code from status %i when the body is not a Problem", (status, code) => {
    const error = parseProblem(status, "<html>Bad Gateway</html>");

    expect(error.code).toBe(code);
    expect(error.message).not.toBe("");
  });

  it("keeps the site key of a human check", () => {
    expect(parseProblem(429, { code: "HUMAN_CHECK_REQUIRED", humanCheckSiteKey: "site-key" })).toMatchObject({ code: "HUMAN_CHECK_REQUIRED", humanCheckSiteKey: "site-key" });
    expect(parseProblem(429, { code: "TOO_MANY_REQUESTS" }).humanCheckSiteKey).toBeUndefined();
  });

  it("does not trust an unknown code and falls back to the status's code", () => {
    expect(parseProblem(409, { code: "SOMETHING_NEW", detail: "x" }).code).toBe("CONFLICT");
    expect(parseProblem(500, { code: "SOMETHING_NEW", detail: "x" }).code).toBe("INTERNAL_ERROR");
  });
});
