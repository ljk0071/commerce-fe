import { expect, test, type Page } from "@playwright/test";
import { USES_MOCK } from "./env";
import { DESKTOP, findProduct } from "./support";
import { fakeToss } from "./toss";

/**
 * The whole shop in one run, the way a shopper goes through it: browse, sign up, log out, add to the cart while
 * logged out and log in, change the cart, order, pay, find the order again, cancel it (a refund once paid) and log
 * out. `npm run tour` opens a browser and slows down with a caption for each step, for a person to watch;
 * in the normal e2e run it goes at full speed as one more test.
 *
 * Payment uses the fake Toss SDK of the other e2e specs. The mock server approves its paymentKey, so the order is
 * paid and the cancel refunds it. A real backend asks the real Toss, which refuses a made-up paymentKey: the tour
 * then shows that failure and cancels the unpaid order.
 */

const PAUSE_MS = Number(process.env.TOUR_PAUSE_MS ?? 0);
const WATCHED = PAUSE_MS > 0;

test.use({ ...DESKTOP, launchOptions: { slowMo: WATCHED ? 150 : 0 } });

const CAPTION_KEY = "e2e-tour-caption";

/** Draws the caption that sessionStorage holds on every page the tour opens. It is aria-hidden, so no locator sees it. */
function installCaption(key: string) {
  const draw = () => {
    const text = sessionStorage.getItem(key);
    if (!text || !document.body) return;
    let box = document.getElementById(key);
    if (!box) {
      box = document.createElement("div");
      box.id = key;
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = [
        "position:fixed",
        "inset-inline:16px",
        "inset-block-end:16px",
        "z-index:2147483647",
        "pointer-events:none",
        "padding:12px 16px",
        "border-radius:12px",
        "background:rgb(25 31 40 / 0.88)",
        "color:#fff",
        "font:600 18px/1.4 system-ui, sans-serif",
        "text-align:center",
      ].join(";");
      document.body.append(box);
    }
    box.textContent = text;
  };
  (window as unknown as Record<string, () => void>).__drawTourCaption = draw;
  document.addEventListener("DOMContentLoaded", draw);
  new MutationObserver(draw).observe(document, { childList: true });
}

let stepNumber = 0;

/** Starts a step: shows its caption and, when watched, gives the person time to read it. */
async function step(page: Page, title: string, body: () => Promise<void>) {
  stepNumber += 1;
  const caption = `${stepNumber}. ${title}`;
  await test.step(caption, async () => {
    if (WATCHED) {
      await page
        .evaluate(
          ([key, text]) => {
            sessionStorage.setItem(key!, text!);
            (window as unknown as Record<string, (() => void) | undefined>).__drawTourCaption?.();
          },
          [CAPTION_KEY, caption],
        )
        .catch(() => {});
      await page.waitForTimeout(PAUSE_MS);
    }
    await body();
    if (WATCHED) await page.waitForTimeout(PAUSE_MS);
  });
}

const ADDRESS = {
  "받는 분": "김투어",
  "휴대폰 번호": "010-1234-5678",
  우편번호: "06236",
  주소: "서울시 강남구 테헤란로 1",
} as const;

const toast = (page: Page) => page.getByRole("region", { name: "알림" });
const orderStatus = (page: Page) => page.getByRole("main").locator("[data-status]");
const header = (page: Page) => page.getByRole("banner");

async function search(page: Page, text: string) {
  await page.getByRole("searchbox", { name: "상품 검색" }).fill(text);
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await expect(page).toHaveURL(/[?&]q=/);
}

test("tour: every feature from browsing to a refunded order, as one shopper", async ({ page, request, browserName }) => {
  test.skip(browserName !== "chromium", "The tour runs once, in Chromium.");
  test.setTimeout(WATCHED ? 15 * 60_000 : 120_000);
  stepNumber = 0;
  await page.addInitScript(installCaption, CAPTION_KEY);
  await fakeToss(page, { kind: "approve", paymentKey: `tgen_tour_${Date.now()}` });

  // Two products that can take 2 of each, picked through the API so the tour never meets a sold-out one.
  const first = await findProduct(request, (p) => p.stockQuantity >= 20 && p.maxPerOrder >= 2);
  const second = await findProduct(request, (p) => p.id !== first.id && p.category.id !== first.category.id && p.stockQuantity >= 20 && p.maxPerOrder >= 2);
  const email = `tour-${Date.now()}@example.com`;
  const password = "tour-password-1";

  await step(page, "홈에서 상품 목록 보기", async () => {
    await page.goto("/");
    await expect(page.locator("#all-products article").first()).toBeVisible();
  });

  await step(page, `카테고리 "${first.category.name}" 고르기`, async () => {
    await page.getByRole("navigation", { name: "카테고리" }).getByRole("link", { name: first.category.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`category=${first.category.slug}`));
    await expect(page.locator("#all-products article").first()).toBeVisible();
  });

  await step(page, "낮은 가격순으로 정렬하기", async () => {
    await page.getByRole("navigation", { name: "정렬" }).getByRole("link", { name: "낮은 가격순" }).click();
    await expect(page).toHaveURL(/sort=PRICE_ASC/);
    await expect(page.locator("#all-products article").first()).toBeVisible();
  });

  await step(page, "회원가입 하기", async () => {
    await header(page).getByRole("link", { name: "로그인" }).click();
    await page.getByRole("dialog", { name: "로그인" }).getByRole("link", { name: "회원가입" }).click();
    await expect(page).toHaveURL(/\/signup/);
    await page.getByLabel("이메일").fill(email);
    await page.getByLabel("이름").fill("투어 사용자");
    await page.locator("#new-password").fill(password);
    await page.getByRole("button", { name: "회원가입", exact: true }).click();
    await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
  });

  await step(page, "로그아웃 하기", async () => {
    await page.getByRole("button", { name: "로그아웃" }).click();
    await expect(header(page).getByRole("link", { name: "로그인" })).toBeVisible();
  });

  await step(page, `"${first.name}" 검색하기`, async () => {
    await search(page, first.name);
    await expect(page.locator("#all-products article").first()).toContainText(first.name);
  });

  await step(page, "상품 상세 열기", async () => {
    await page.locator("#all-products").getByRole("link", { name: first.name }).first().click();
    await expect(page).toHaveURL(`/products/${first.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.name);
  });

  await step(page, "로그인하지 않은 채 2개 담기 → 로그인 창이 열림", async () => {
    await page.getByLabel("수량").selectOption("2");
    await page.getByRole("button", { name: "장바구니 담기" }).click();
    await expect(page.getByRole("dialog", { name: "로그인" })).toContainText("장바구니에 담으려면 로그인해 주세요.");
  });

  await step(page, "로그인하면 기다리던 담기가 이어짐", async () => {
    const dialog = page.getByRole("dialog", { name: "로그인" });
    await dialog.getByLabel("이메일").fill(email);
    await dialog.locator('input[autocomplete="current-password"]').fill(password);
    await dialog.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(toast(page)).toContainText("장바구니에 2개를 담았습니다.");
    await expect(page).toHaveURL(`/products/${first.id}`);
  });

  await step(page, `다른 상품 "${second.name}" 1개 담기`, async () => {
    await search(page, second.name);
    await page.locator("#all-products").getByRole("link", { name: second.name }).first().click();
    await expect(page).toHaveURL(`/products/${second.id}`);
    await page.getByRole("button", { name: "장바구니 담기" }).click();
    await expect(toast(page)).toContainText("장바구니에 1개를 담았습니다.");
  });

  await step(page, "장바구니에서 수량 늘리기", async () => {
    await header(page).getByRole("link", { name: "장바구니" }).click();
    await expect(page).toHaveURL("/cart");
    const line = page.getByRole("main").getByRole("article").filter({ hasText: second.name });
    await expect(line).toContainText("수량 1개");
    await page.getByRole("button", { name: `${second.name} 수량 늘리기` }).click();
    await expect(line).toContainText("수량 2개");
  });

  await step(page, "배송지를 적고 주문하기", async () => {
    await page.getByRole("link", { name: /주문하기/ }).click();
    await expect(page).toHaveURL("/checkout");
    for (const [label, value] of Object.entries(ADDRESS)) await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
  });
  const orderId = new URL(page.url()).pathname.split("/").pop()!;

  await step(page, "토스 결제창으로 결제하기 (테스트용 가짜 토스)", async () => {
    await page.getByRole("link", { name: "결제하기" }).click();
    await expect(page).toHaveURL(`/orders/${orderId}/payment`);
    const pay = page.getByRole("button", { name: /결제하기$/ });
    await expect(pay).not.toHaveAttribute("aria-disabled");
    await pay.click();
    if (USES_MOCK) {
      await expect(page).toHaveURL(`/orders/${orderId}?paid=1`);
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
      await expect(page.getByRole("region", { name: "결제 정보" })).toBeVisible();
    } else {
      // The real Toss does not know the fake window's paymentKey, so the backend refuses the payment.
      await expect(page).toHaveURL(new RegExp(`/orders/${orderId}/payment/fail\\?`));
      await page.getByRole("link", { name: "주문 상세로" }).click();
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
    }
  });

  await step(page, "주문 내역에서 주문 찾기", async () => {
    await header(page).getByRole("link", { name: "주문 내역" }).click();
    await expect(page).toHaveURL("/orders");
    await page.locator(`a[href="/orders/${orderId}"]`).first().click();
    await expect(page).toHaveURL(`/orders/${orderId}`);
  });

  await step(page, USES_MOCK ? "결제한 주문 취소하기 (환불)" : "결제하지 않은 주문 취소하기", async () => {
    await page.getByRole("button", { name: "주문 취소", exact: true }).click();
    await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
    await expect(orderStatus(page)).toHaveAttribute("data-status", "CANCELLED");
    await expect(page.getByRole("button", { name: "주문 취소", exact: true })).toHaveCount(0);
  });

  await step(page, "로그아웃 하기", async () => {
    await page.getByRole("button", { name: "로그아웃" }).click();
    await expect(header(page).getByRole("link", { name: "로그인" })).toBeVisible();
  });

  if (USES_MOCK) {
    await step(page, "소셜 로그인 (목 서버의 Google 동의 화면)", async () => {
      await header(page).getByRole("link", { name: "로그인" }).click();
      await page.getByRole("dialog", { name: "로그인" }).getByRole("link", { name: "Google로 로그인" }).click();
      await page.getByRole("button", { name: "허용" }).click();
      await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    });
  }

  await step(page, "끝", async () => {});
});
