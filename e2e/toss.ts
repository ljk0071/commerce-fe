import type { Page } from "@playwright/test";

/** The script URL that @tosspayments/tosspayments-sdk's loadTossPayments adds to the page. */
export const TOSS_SDK_URL = "https://js.tosspayments.com/v2/standard";

/** What the fake payment window does when the buyer presses pay. */
export type FakeTossOutcome =
  | { kind: "approve"; paymentKey: string; amount?: number }
  | { kind: "cancel" }
  | { kind: "reject"; code: string; message: string };

/**
 * A stand-in for the Toss SDK v2 with the widget calls the app uses. renderPaymentMethods and renderAgreement draw
 * a small iframe each, like the real widget; requestPayment goes to successUrl or failUrl the way the Toss window does,
 * so the amount in the successUrl is the one setAmount got.
 */
const FAKE_SDK = String.raw`
(() => {
  const state = (window.__fakeToss ??= { outcome: { kind: "approve", paymentKey: "tgen_fake" } });
  const frame = (selector, title, body) => {
    const host = document.querySelector(selector);
    if (!host) throw { code: "INVALID_SELECTOR", message: "selector " + selector + " not found" };
    if (host.querySelector("iframe")) throw { code: "ALREADY_RENDERED", message: "one widget per selector" };
    const iframe = document.createElement("iframe");
    iframe.title = title;
    iframe.style.cssText = "display:block;inline-size:100%;block-size:7rem;border:0;background:#fff";
    iframe.srcdoc = '<!doctype html><html lang="ko"><body style="font:16px sans-serif;margin:12px;color:#191f28">' + body + "</body></html>";
    host.append(iframe);
    return { destroy: async () => iframe.remove() };
  };
  window.TossPayments = () => {
    return {
      widgets() {
        let amount;
        return {
          async setAmount(value) {
            amount = value;
          },
          async renderPaymentMethods(options) {
            const widget = frame(options.selector, "결제 수단 (가짜 토스)", "<p>가짜 결제수단: 카드</p>");
            return { ...widget, on() {} };
          },
          async renderAgreement(options) {
            const widget = frame(options.selector, "약관 동의 (가짜 토스)", "<p>[필수] 결제 서비스 이용 약관 동의함</p>");
            return { ...widget, on() {} };
          },
          async requestPayment(request) {
            const outcome = state.outcome;
            if (outcome.kind === "approve") {
              const query = new URLSearchParams({
                paymentType: "NORMAL",
                orderId: request.orderId,
                paymentKey: outcome.paymentKey,
                amount: String(outcome.amount ?? amount.value),
              });
              location.assign(request.successUrl + "?" + query);
            } else if (outcome.kind === "cancel") {
              location.assign(request.failUrl + "?" + new URLSearchParams({ code: "PAY_PROCESS_CANCELED", message: "사용자에 의해 결제가 취소되었습니다." }));
            } else {
              location.assign(request.failUrl + "?" + new URLSearchParams({ code: outcome.code, message: outcome.message, orderId: request.orderId }));
            }
          },
        };
      },
    };
  };
})();
`;

/** Serves the fake SDK in place of Toss's script and sets what the fake payment window answers. */
export async function fakeToss(page: Page, outcome: FakeTossOutcome = { kind: "approve", paymentKey: `tgen_${Date.now()}` }) {
  await page.addInitScript((value) => {
    (window as unknown as { __fakeToss: unknown }).__fakeToss = { outcome: value };
  }, outcome);
  await page.route(TOSS_SDK_URL, (route) => route.fulfill({ contentType: "text/javascript", body: FAKE_SDK }));
}

