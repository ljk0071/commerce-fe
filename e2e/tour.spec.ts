import { expect, test, type Page } from "@playwright/test";
import { USES_MOCK } from "./env";
import { CAPTION_KEY, installCaption, resetSteps, step, WATCHED } from "./steps";
import { DESKTOP, findProduct, hydrated, mailedLink } from "./support";
import { answerTossTestWindow, fakeToss } from "./toss";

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

test.use({ ...DESKTOP, launchOptions: { slowMo: WATCHED ? 150 : 0 } });

const ADDRESS = {
  "받는 분": "김투어",
  "휴대폰 번호": "01012345678",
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

test("tour: every feature from browsing to a refunded order, as one shopper", async ({ page, request }) => {
  test.setTimeout(WATCHED ? 15 * 60_000 : 120_000);
  resetSteps();
  await page.addInitScript(installCaption, CAPTION_KEY);
  // The mock runs offline with a stand-in for the Toss SDK; a real backend gets Toss's own test window.
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_tour_${crypto.randomUUID()}` });

  // Two products that can take 2 of each, picked through the API so the tour never meets a sold-out one.
  const first = await findProduct(request, (p) => p.stockQuantity >= 20 && p.maxPerOrder >= 2);
  const second = await findProduct(request, (p) => p.id !== first.id && p.category.id !== first.category.id && p.stockQuantity >= 20 && p.maxPerOrder >= 2);
  const email = `tour-${crypto.randomUUID()}@example.com`;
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
    await page.getByRole("button", { name: "가입 메일 받기" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText("메일을 보냈습니다.");
  });

  await step(page, "메일의 링크를 열어 가입 마치기", async () => {
    await page.goto(await mailedLink(request, email, "/signup"));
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

  await step(page, USES_MOCK ? "토스 결제창으로 결제하기 (목 서버용 가짜 토스)" : "토스 테스트 결제창으로 결제하기 (퀵계좌이체, 돈은 나가지 않음)", async () => {
    await page.getByRole("link", { name: "결제하기" }).click();
    await expect(page).toHaveURL(`/orders/${orderId}/payment`);
    const pay = page.getByRole("button", { name: /결제하기$/ });
    await expect(pay).not.toHaveAttribute("aria-disabled");
    await pay.click();
    if (!USES_MOCK) await answerTossTestWindow(page);
    await expect(page).toHaveURL(`/orders/${orderId}?paid=1`, { timeout: 30_000 });
    await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
    await expect(page.getByRole("region", { name: "결제 정보" })).toBeVisible();
  });

  await step(page, "주문 내역에서 주문 찾기", async () => {
    await header(page).getByRole("link", { name: "주문 내역" }).click();
    await expect(page).toHaveURL("/orders");
    await page.locator(`a[href="/orders/${orderId}"]`).first().click();
    await expect(page).toHaveURL(`/orders/${orderId}`);
  });

  await step(page, "결제한 주문 취소하기 (환불)", async () => {
    const cancel = page.getByRole("button", { name: "주문 취소", exact: true });
    await hydrated(cancel);
    await cancel.click();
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
