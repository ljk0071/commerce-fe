import { expect, test, type Page } from "@playwright/test";
import { USES_MOCK } from "./env";
import {
  cancelOrderViaApi,
  checkoutViaApi,
  confirmViaApi,
  createOrderViaApi,
  createUser,
  DESKTOP,
  findProduct,
  MOBILE,
  putInCart,
  signIn,
  type TestUser,
} from "./support";
import { fakeToss } from "./toss";

/**
 * Before and after shots for a design pass. DESIGN_SHOTS=before or DESIGN_SHOTS=after names the set, and
 * DESIGN_SHOTS_DIR picks the folder under docs/screenshots (design by default).
 */
const SET = process.env.DESIGN_SHOTS;
const DIR = process.env.DESIGN_SHOTS_DIR ?? "design";
test.skip(!SET, "Set DESIGN_SHOTS=before or DESIGN_SHOTS=after to write docs/screenshots/<DESIGN_SHOTS_DIR>.");

interface Fixture {
  user: TestUser;
  /** A user with an empty cart and no orders, for the empty states. */
  emptyUser: TestUser;
  productId: string;
  orderId: string;
  /** Only the mock's fake Toss approves a made-up paymentKey, so a real backend has no paid order here. */
  paidOrderId: string | null;
}

let fixture: Fixture;

test.beforeAll(async ({ request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  let paidOrderId: string | null = null;
  if (USES_MOCK) {
    await putInCart(request, user, product.id, 1);
    paidOrderId = await createOrderViaApi(request, user);
    const { tossOrderId, amount } = await checkoutViaApi(request, user, paidOrderId);
    const paid = await confirmViaApi(request, user, paidOrderId, crypto.randomUUID(), {
      paymentKey: `tgen_design_${paidOrderId}`,
      tossOrderId,
      amount: amount.amount,
    });
    expect(paid.status()).toBe(200);
  }
  // A cancelled order, so the order list shows the one status set in color.
  await putInCart(request, user, product.id, 1);
  await cancelOrderViaApi(request, user, await createOrderViaApi(request, user));
  await putInCart(request, user, product.id, 1);
  fixture = { user, emptyUser: await createUser(request), productId: product.id, orderId, paidOrderId };
});

interface Shot {
  name: string;
  path: () => string;
  signedIn: boolean;
  /** Sign in as the user with an empty cart and no orders instead of the buyer. */
  empty?: boolean;
  /** Runs before navigation, such as routing the Toss SDK. */
  route?: (page: Page) => Promise<unknown>;
  prepare?: (page: Page) => Promise<void>;
  /** The state only exists in one layout: "더 보기" is the mobile feed's control, page links are the desktop one. */
  only?: "mobile" | "desktop";
  /** Skip when the run cannot build the state, such as a paid order on a real backend. */
  needsMock?: boolean;
}

/** Waits for the images and the heading face, which may still be decoding or swapping when the shot is taken. */
async function settle(page: Page) {
  await page
    .waitForFunction(() => Array.from(document.images).every((image) => image.complete), null, { timeout: 5_000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
}

/** Waits until the toast's entrance has finished, so the shot shows it at rest. */
async function settledToast(page: Page, text: string) {
  const toast = page.getByRole("region", { name: "알림" }).locator("[popover]");
  await expect(toast).toContainText(text);
  await toast.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
}

const SHOTS: Shot[] = [
  { name: "product-list", path: () => "/", signedIn: false },
  {
    name: "login-dialog",
    path: () => "/",
    signedIn: false,
    prepare: async (page) => {
      await page.getByRole("banner").getByRole("link", { name: "장바구니" }).click();
      await expect(page.getByRole("dialog", { name: "로그인" })).toBeVisible();
    },
  },
  {
    name: "product-list-pagination",
    path: () => "/",
    signedIn: false,
    only: "desktop",
    prepare: async (page) => {
      await page.getByRole("navigation", { name: "페이지" }).scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    },
  },
  {
    name: "product-list-more",
    path: () => "/",
    signedIn: false,
    only: "mobile",
    prepare: async (page) => {
      await page.getByRole("button", { name: "더 보기" }).scrollIntoViewIfNeeded();
    },
  },
  { name: "product-detail", path: () => `/products/${fixture.productId}`, signedIn: true },
  {
    name: "toast",
    path: () => `/products/${fixture.productId}`,
    signedIn: true,
    prepare: async (page) => {
      await page.getByLabel("수량").selectOption("2");
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      await settledToast(page, "장바구니에 2개를 담았습니다.");
    },
  },
  { name: "cart", path: () => "/cart", signedIn: true },
  { name: "empty-cart", path: () => "/cart", signedIn: true, empty: true },
  { name: "checkout", path: () => "/checkout", signedIn: true },
  {
    name: "checkout-invalid",
    path: () => "/checkout",
    signedIn: true,
    prepare: async (page) => {
      const phone = page.getByRole("textbox", { name: "휴대폰 번호", exact: true });
      await phone.fill("123");
      await page.getByRole("textbox", { name: "우편번호", exact: true }).focus();
      await expect(phone).toHaveAttribute("aria-invalid", "true");
      await phone.scrollIntoViewIfNeeded();
    },
  },
  {
    name: "payment",
    path: () => `/orders/${fixture.orderId}/payment`,
    signedIn: true,
    route: (page) => fakeToss(page),
    prepare: async (page) => {
      await expect(page.getByRole("button", { name: /결제하기$/ })).not.toHaveAttribute("aria-disabled", { timeout: 30_000 });
      await page.waitForTimeout(1_000);
    },
  },
  { name: "payment-success", path: () => `/orders/${fixture.paidOrderId}?paid=1`, signedIn: true, needsMock: true },
  {
    name: "payment-fail",
    path: () =>
      `/orders/${fixture.orderId}/payment/fail?code=REJECT_CARD_PAYMENT&message=${encodeURIComponent("한도초과 혹은 잔액부족으로 결제에 실패했습니다.")}`,
    signedIn: true,
  },
  { name: "order-detail", path: () => `/orders/${fixture.orderId}`, signedIn: true },
  {
    name: "cancel-dialog",
    path: () => `/orders/${fixture.orderId}`,
    signedIn: true,
    prepare: async (page) => {
      await page.getByRole("button", { name: "주문 취소", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  { name: "orders", path: () => "/orders", signedIn: true },
  { name: "empty-orders", path: () => "/orders", signedIn: true, empty: true },
  { name: "no-results", path: () => "/?q=zzzz", signedIn: false },
  {
    name: "list-load-failure",
    path: () => "/",
    signedIn: false,
    only: "mobile",
    route: (page) => page.route("**/bff/products**", (route) => route.fulfill({ status: 500, contentType: "application/json", body: "{}" })),
    prepare: async (page) => {
      await page.getByRole("button", { name: "더 보기" }).dispatchEvent("click");
      const alert = page.getByRole("main").getByRole("alert");
      await expect(alert).toContainText("더 불러오지 못했습니다");
      await alert.scrollIntoViewIfNeeded();
    },
  },
  { name: "login", path: () => "/login", signedIn: false },
  { name: "signup", path: () => "/signup", signedIn: false },
  { name: "not-found", path: () => "/no-such-page", signedIn: false },
  {
    name: "error",
    path: () => "/",
    signedIn: false,
    // error.tsx has no backend switch to flip, so the shot breaks the list on the client: a saved feed with a
    // missing item makes the restored list throw while rendering, and the segment's error boundary takes over.
    prepare: async (page) => {
      await page.locator('#all-products ul[role="list"] article h2 a').first().click();
      await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
      await page.evaluate(() => {
        const key = "feed:products?";
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as { state: { items: unknown[] } } | null;
        if (!saved) throw new Error("no saved feed to break");
        saved.state.items = [null];
        sessionStorage.setItem(key, JSON.stringify(saved));
      });
      await page.goBack();
      await expect(page.getByRole("heading", { level: 1, name: "페이지를 불러오지 못했습니다" })).toBeVisible();
    },
  },
];

for (const [device, use] of [
  ["mobile-dark", { ...MOBILE, colorScheme: "dark" }],
  ["desktop-light", { ...DESKTOP, colorScheme: "light" }],
] as const) {
  test.describe(device, () => {
    test.use(use);
    for (const shot of SHOTS) {
      if (shot.only && !device.startsWith(shot.only)) continue;
      test(`design shot: ${shot.name} on ${device}`, async ({ page, context }) => {
        test.skip(Boolean(shot.needsMock) && !USES_MOCK, "needs the mock's fake Toss");
        if (shot.signedIn) await signIn(context, shot.empty ? fixture.emptyUser : fixture.user);
        await shot.route?.(page);
        await page.goto(shot.path());
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await shot.prepare?.(page);
        await settle(page);
        await page.screenshot({ path: `docs/screenshots/${DIR}/${SET}-${shot.name}-${device}.png` });
      });
    }
  });
}

// The front page in the two pairings the loop above does not cover, so the home banner is on record on both
// layouts in both themes.
for (const [device, use] of [
  ["mobile-light", { ...MOBILE, colorScheme: "light" }],
  ["desktop-dark", { ...DESKTOP, colorScheme: "dark" }],
] as const) {
  test.describe(device, () => {
    test.use(use);
    test(`design shot: product-list on ${device}`, async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await settle(page);
      await page.screenshot({ path: `docs/screenshots/${DIR}/${SET}-product-list-${device}.png` });
    });
  });
}
