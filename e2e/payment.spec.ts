import { expect, test, type Page } from "@playwright/test";
import { confirmIdempotencyKey } from "../src/features/payment/toss-return";
import { APP_URL, USES_MOCK } from "./env";
import {
  cancelOrderViaApi,
  checkoutViaApi,
  confirmViaApi,
  createOrderViaApi,
  createUser,
  DESKTOP,
  findProduct,
  getOrderViaApi,
  putInCart,
  signIn,
  type TestUser,
} from "./support";
import { alterSuccessUrl, answerTossTestWindow, fakeToss, TOSS_SDK_URL } from "./toss";

test.use(DESKTOP);

const won = (amount: number) => `${new Intl.NumberFormat("ko-KR").format(amount)}원`;
const orderStatus = (page: Page) => page.getByRole("main").locator("[data-status]");
const payButton = (page: Page) => page.getByRole("button", { name: /결제하기$/ });

/** A signed-in user with one order waiting for payment. */
async function pendingOrder(page: Page, request: Parameters<typeof createUser>[0]) {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await signIn(page.context(), user);
  const checkout = await checkoutViaApi(request, user, orderId);
  return { user, orderId, checkout };
}

async function openPayment(page: Page, orderId: string) {
  await page.goto(`/orders/${orderId}/payment`);
  await expect(page.getByRole("heading", { level: 1, name: "결제" })).toBeVisible();
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
}

async function expectPending(request: Parameters<typeof createUser>[0], user: TestUser, orderId: string) {
  expect((await getOrderViaApi(request, user, orderId)).status).toBe("PENDING_PAYMENT");
}

test("payment: paying through the Toss widget shows PAID with the payment summary", async ({ page, request }) => {
  const { orderId, checkout } = await pendingOrder(page, request);
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_ok_${orderId}` });

  await page.goto(`/orders/${orderId}`);
  await page.getByRole("link", { name: "결제하기" }).click();
  await expect(page).toHaveURL(`/orders/${orderId}/payment`);
  await expect(payButton(page)).toHaveAccessibleName(`${won(checkout.amount.amount)} 결제하기`);
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
  const returned = page.waitForRequest((req) => req.url().includes("/payment/success?"), { timeout: 60_000 });
  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page);

  // Toss returns to the absolute successUrl on this origin, with the Toss order id and the amount the widget got.
  const successUrl = new URL((await returned).url());
  expect(`${successUrl.origin}${successUrl.pathname}`).toBe(`${APP_URL}/orders/${orderId}/payment/success`);
  expect(successUrl.searchParams.get("orderId")).toBe(checkout.tossOrderId);
  expect(successUrl.searchParams.get("amount")).toBe(String(checkout.amount.amount));
  await expect(page).toHaveURL(`/orders/${orderId}?paid=1`);
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
  await expect(page.getByText("결제를 마쳤습니다.")).toBeVisible();
  const summary = page.getByRole("region", { name: "결제 정보" });
  // The fake window pays by card; Toss's test window pays with its 퀵계좌이체 demo.
  await expect(summary).toContainText(USES_MOCK ? "카드" : "계좌이체");
  await expect(summary.getByRole("link", { name: "토스페이먼츠 영수증 보기" })).toHaveAttribute("href", /^https:\/\//);
  await expect(page.getByRole("link", { name: "결제하기" })).toHaveCount(0);
});

test("payment: closing the Toss window is a cancel, not an error, and the order can still be paid", async ({ page, request }) => {
  const { user, orderId } = await pendingOrder(page, request);
  if (USES_MOCK) await fakeToss(page, { kind: "close" });
  await openPayment(page, orderId);

  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page, "close");
  // On a PC Toss's window is an iframe: closing it rejects requestPayment with USER_CANCEL and the page stays.
  await expect(page).toHaveURL(`/orders/${orderId}/payment`);
  await expect(page.getByRole("main").getByText("결제를 취소했습니다. 다시 결제하려면 결제하기를 눌러 주세요.")).toBeVisible();
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
  await expectPending(request, user, orderId);
});

test("payment: unticking the required terms disables the pay button until they are ticked again", async ({ page, request }) => {
  test.skip(!USES_MOCK, "The real terms widget is Toss's own markup; only the fake's checkbox is ours to drive.");
  const { orderId } = await pendingOrder(page, request);
  await fakeToss(page);
  await openPayment(page, orderId);
  const terms = page.frameLocator("#payment-agreement iframe").getByRole("checkbox");

  await terms.uncheck();
  await expect(payButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("필수 약관에 동의해야 결제할 수 있습니다.")).toBeVisible();
  await terms.check();
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
});

test("payment: cancelling where Toss takes over the page (mobile) comes back to the fail page as a cancel", async ({ page, request }) => {
  test.skip(!USES_MOCK, "Toss's test window redirects only on a phone.");
  const { user, orderId } = await pendingOrder(page, request);
  await fakeToss(page, { kind: "cancel" });
  await openPayment(page, orderId);

  await payButton(page).click();
  await expect(page).toHaveURL(new RegExp(`^${APP_URL}/orders/${orderId}/payment/fail\\?code=PAY_PROCESS_CANCELED`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("결제를 취소했습니다");
  await expect(page.getByText(/오류 코드/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "다시 결제하기" })).toHaveAttribute("href", `/orders/${orderId}/payment`);
  await expectPending(request, user, orderId);
});

test("payment: a Toss rejection at confirm shows the Toss message and keeps the order payable", async ({ page, request }) => {
  // The mock's fake Toss rejects a fail_ key with REJECT_CARD_PAYMENT. On a real backend, Toss's test window approves
  // and the successUrl comes back with a paymentKey Toss never issued, which Toss's confirm API refuses.
  const { user, orderId } = await pendingOrder(page, request);
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `fail_card_${orderId}` });
  else await alterSuccessUrl(page, (query) => query.set("paymentKey", `tviva_unknown_${orderId.replaceAll("-", "")}`));
  await openPayment(page, orderId);

  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page);

  await expect(page).toHaveURL(new RegExp(`/orders/${orderId}/payment/fail\\?`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("결제하지 못했습니다");
  await expect(page.getByText(/^오류 코드 [A-Z_]+$/)).toBeVisible();
  if (USES_MOCK) {
    await expect(page.getByText("한도초과 혹은 잔액부족으로 결제에 실패했습니다.")).toBeVisible();
    await expect(page.getByText("오류 코드 REJECT_CARD_PAYMENT")).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "다시 결제하기" })).toBeVisible();
  await expectPending(request, user, orderId);
});

test("payment: a tampered amount in the successUrl is refused with PAYMENT_AMOUNT_MISMATCH and the order stays PENDING_PAYMENT", async ({
  page,
  request,
}) => {
  const { user, orderId, checkout } = await pendingOrder(page, request);
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_cheap_${orderId}`, amount: 100 });
  else await alterSuccessUrl(page, (query) => query.set("amount", "100"));
  await openPayment(page, orderId);

  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page);

  await expect(page).toHaveURL(new RegExp(`/orders/${orderId}/payment/fail\\?code=PAYMENT_AMOUNT_MISMATCH`));
  await expect(page.getByText("오류 코드 PAYMENT_AMOUNT_MISMATCH")).toBeVisible();
  await expectPending(request, user, orderId);
  expect(checkout.amount.amount).not.toBe(100);
});

test("payment: loading the successUrl again replays the confirm with the same Idempotency-Key and charges once", async ({ page, request }) => {
  const { user, orderId, checkout } = await pendingOrder(page, request);
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_refresh_${orderId}` });
  await openPayment(page, orderId);
  const returned = page.waitForRequest((req) => req.url().includes("/payment/success?"), { timeout: 60_000 });
  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page);
  const paymentKey = new URL((await returned).url()).searchParams.get("paymentKey")!;
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
  const firstApproval = (await getOrderViaApi(request, user, orderId)).payment?.approvedAt;

  const query = new URLSearchParams({ paymentType: "NORMAL", orderId: checkout.tossOrderId, paymentKey, amount: String(checkout.amount.amount) });
  await page.goto(`/orders/${orderId}/payment/success?${query}`);

  await expect(page).toHaveURL(`/orders/${orderId}?paid=1`);
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
  expect((await getOrderViaApi(request, user, orderId)).payment?.approvedAt).toBe(firstApproval);
  // The backend stored the key the app derived from paymentKey: the same body replays, another body is refused.
  const key = await confirmIdempotencyKey(paymentKey);
  const body = { paymentKey, tossOrderId: checkout.tossOrderId, amount: checkout.amount.amount };
  expect((await confirmViaApi(request, user, orderId, key, body)).status()).toBe(200);
  const reused = await confirmViaApi(request, user, orderId, key, { ...body, amount: body.amount + 1 });
  expect(reused.status()).toBe(422);
  expect(((await reused.json()) as { code: string }).code).toBe("IDEMPOTENCY_KEY_REUSED");
});

test("payment: the pay button waits for the widgets, and a failed SDK load offers a reload", async ({ page, request }) => {
  const { orderId } = await pendingOrder(page, request);
  await page.route(TOSS_SDK_URL, (route) => route.abort("connectionrefused"));

  await page.goto(`/orders/${orderId}/payment`);

  await expect(page.getByRole("main").getByRole("alert")).toContainText("결제 화면을 불러오지 못했습니다.");
  await expect(payButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(payButton(page)).toHaveAccessibleDescription("결제 수단을 불러오지 못해 결제할 수 없습니다.");

  await page.unrouteAll();
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await fakeToss(page);
  await page.route(TOSS_SDK_URL, async (route) => {
    await gate;
    await route.fallback();
  });
  await page.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(payButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(payButton(page)).toHaveAccessibleDescription("결제 수단을 불러오는 중입니다.");
  release();
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("payment: an order that is no longer payable shows ORDER_NOT_PAYABLE instead of the widget", async ({ page, request }) => {
  const { user, orderId } = await pendingOrder(page, request);
  await cancelOrderViaApi(request, user, orderId);
  await fakeToss(page);

  await page.goto(`/orders/${orderId}/payment`);

  await expect(page.getByText("취소된 주문은 결제할 수 없습니다.")).toBeVisible();
  await expect(payButton(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "주문 상세로" })).toHaveAttribute("href", `/orders/${orderId}`);
});
