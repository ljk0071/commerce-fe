import { expect, type Frame, type Page } from "@playwright/test";

/** The script URL that @tosspayments/tosspayments-sdk's loadTossPayments adds to the page. */
export const TOSS_SDK_URL = "https://js.tosspayments.com/v2/standard";

/** What the fake payment window does when the buyer presses pay. */
export type FakeTossOutcome =
  | { kind: "approve"; paymentKey: string; amount?: number }
  /** The buyer closes the window on a PC, where it is an iframe over the page. */
  | { kind: "close" }
  /** The buyer cancels on mobile, where Toss took over the page. */
  | { kind: "cancel" }
  | { kind: "reject"; code: string; message: string };

/**
 * A stand-in for the Toss SDK v2 with the widget calls the app uses. renderPaymentMethods and renderAgreement draw
 * a small iframe each, like the real widget; requestPayment goes to successUrl or failUrl the way the Toss window does,
 * so the amount in the successUrl is the one setAmount got. Error codes and the orderId rule are the real SDK's, measured
 * on 2026-12-20.
 */
const FAKE_SDK = String.raw`
(() => {
  const state = (window.__fakeToss ??= { outcome: { kind: "approve", paymentKey: "tgen_fake" } });
  const frame = (selector, title, body, renderedCode) => {
    const host = document.querySelector(selector);
    if (!host) throw { code: "INVALID_SELECTOR", message: "selector " + selector + " not found" };
    if (host.querySelector("iframe")) throw { code: renderedCode, message: "one widget per selector" };
    const iframe = document.createElement("iframe");
    iframe.title = title;
    iframe.style.cssText = "display:block;inline-size:100%;block-size:7rem;border:0;background:#fff";
    iframe.srcdoc = '<!doctype html><html lang="ko"><body style="font:16px sans-serif;margin:12px;color:#191f28">' + body + "</body></html>";
    host.append(iframe);
    return { iframe, destroy: async () => iframe.remove() };
  };
  window.TossPayments = () => {
    return {
      widgets() {
        let amount;
        let agreed = true;
        return {
          async setAmount(value) {
            amount = value;
          },
          async renderPaymentMethods(options) {
            const widget = frame(options.selector, "결제 수단 (가짜 토스)", "<p>가짜 결제수단: 카드</p>", "PAYMENT_METHODS_WIDGET_ALREADY_RENDERED");
            return { destroy: widget.destroy, on() {} };
          },
          async renderAgreement(options) {
            const terms = '<label><input type="checkbox" checked> [필수] 결제 서비스 이용 약관 동의</label>';
            const { iframe, destroy } = frame(options.selector, "약관 동의 (가짜 토스)", terms, "AGREEMENT_WIDGET_ALREADY_RENDERED");
            const listeners = [];
            iframe.addEventListener("load", () => {
              iframe.contentDocument.querySelector("input")?.addEventListener("change", (event) => {
                agreed = event.target.checked;
                for (const listener of listeners) listener({ agreedRequiredTerms: agreed });
              });
            });
            return { destroy, on: (event, listener) => void (event === "agreementStatusChange" && listeners.push(listener)) };
          },
          async requestPayment(request) {
            if (!/^[A-Za-z0-9_=-]{10,64}$/.test(request.orderId)) throw { code: "INVALID_PARAMETERS", message: "orderId: 10 to 64 letters, digits, -, _ or =" };
            if (!agreed) throw { code: "NEED_AGREEMENT_WITH_REQUIRED_TERMS", message: "필수 약관에 동의해주세요." };
            const outcome = state.outcome;
            if (outcome.kind === "close") throw { code: "USER_CANCEL", message: "사용자가 결제를 취소하였습니다" };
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


/**
 * Toss's own test payment window, as a run against a real backend uses it: the real SDK and widget, loaded with the
 * backend's test client key, and the 퀵계좌이체 demo that the widget selects by default. The demo fills in a test phone
 * number and shows its test password, 000000, on screen. Toss approves the payment in its test environment and moves
 * no money; the backend then confirms it, and refunds it on cancel, through Toss's test API.
 */
export const TOSS_DEMO_PASSWORD = "000000";
const DEMO_STEP_TIMEOUT = 30_000;

function demoFrame(page: Page): Frame | undefined {
  return page.frames().find((frame) => frame.url().startsWith("https://toss.im/account-pay/demo"));
}

async function demoAt(page: Page, screen: (path: string) => boolean): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      () => {
        const frame = demoFrame(page);
        found = frame && screen(new URL(frame.url()).pathname) ? frame : undefined;
        return Boolean(found);
      },
      { timeout: DEMO_STEP_TIMEOUT, message: "Toss's test payment window did not reach the next screen" },
    )
    .toBe(true);
  return found!;
}

/** The demo's keypad shuffles its digits, so each press finds the 0 key again. */
async function typeDemoPassword(frame: Frame) {
  for (const digit of TOSS_DEMO_PASSWORD) {
    await frame.getByText(digit, { exact: true }).last().click();
  }
}

/**
 * Drives Toss's test window after the app's pay button: "approve" pays and lets Toss return to successUrl,
 * "close" presses 닫기 on the last screen, which the SDK reports to the app as a cancel.
 */
export async function answerTossTestWindow(page: Page, outcome: "approve" | "close" = "approve") {
  const phone = await demoAt(page, (path) => path === "/account-pay/demo");
  await phone.getByRole("button", { name: "다음" }).click();
  await typeDemoPassword(await demoAt(page, (path) => path.endsWith("/signin")));
  const confirm = await demoAt(page, (path) => path.endsWith("/demo/pay"));
  if (outcome === "close") {
    await confirm.getByRole("button", { name: "닫기" }).click();
    return;
  }
  await confirm.getByRole("button", { name: "결제하기" }).click();
  await typeDemoPassword(await demoAt(page, (path) => path.endsWith("/pay/pin")));
}

/**
 * Changes the query of the next successUrl the browser loads, as someone editing the address bar would. Toss has
 * approved the payment by then, so what the backend does with the changed values is what gets tested.
 */
export async function alterSuccessUrl(page: Page, change: (query: URLSearchParams) => void) {
  let altered = false;
  await page.route(
    (url) => url.pathname.endsWith("/payment/success"),
    async (route) => {
      if (altered || route.request().resourceType() !== "document") return route.fallback();
      altered = true;
      const url = new URL(route.request().url());
      change(url.searchParams);
      await route.fulfill({ status: 302, headers: { location: url.toString() } });
    },
  );
}
