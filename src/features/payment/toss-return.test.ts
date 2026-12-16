import { describe, expect, it } from "vitest";
import { parseFailQuery, parseRetry } from "./toss-return";

describe("parseFailQuery", () => {
  it("reads PAY_PROCESS_CANCELED as the buyer closing the window, not as an error", () => {
    expect(parseFailQuery("PAY_PROCESS_CANCELED", "사용자에 의해 결제가 취소되었습니다.")).toMatchObject({ cancelled: true, title: "결제를 취소했습니다" });
  });

  it("shows the Toss or backend message for a failure, without control characters and at most 200 characters", () => {
    const failure = parseFailQuery("REJECT_CARD_COMPANY", `카드사\u0000에서 거절했습니다.${"가".repeat(300)}`);

    expect(failure).toMatchObject({ code: "REJECT_CARD_COMPANY", cancelled: false, title: "결제하지 못했습니다" });
    expect(failure.message.startsWith("카드사 에서 거절했습니다.")).toBe(true);
    expect([...failure.message]).toHaveLength(200);
  });

  it("drops a code that is not an upper-case Toss or contract code and falls back to our own message", () => {
    expect(parseFailQuery("<script>", "")).toEqual({
      code: null,
      cancelled: false,
      title: "결제하지 못했습니다",
      message: "결제를 마치지 못했습니다. 잠시 후 다시 시도해 주세요.",
    });
  });
});

describe("parseRetry", () => {
  const order = "019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f61";
  const other = "019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f62";
  const success = `/orders/${order}/payment/success?orderId=20261124-000031-abcdefgh&paymentKey=tgen_1&amount=32700`;

  it("keeps this order's successUrl path", () => {
    expect(parseRetry(order, success)).toBe(success);
  });

  it.each([
    ["another order", success.replace(`/orders/${order}/`, `/orders/${other}/`)],
    ["another site", `//evil.example${success}`],
    ["a successUrl without a valid query", `/orders/${order}/payment/success?amount=1`],
  ])("drops %s", (_name, retry) => {
    expect(parseRetry(order, retry)).toBeNull();
  });
});
