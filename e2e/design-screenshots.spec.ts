import { expect, test, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, MOBILE, putInCart, signIn, type TestUser } from "./support";
import { fakeToss } from "./toss";

/** Before and after shots for the impeccable design pass. DESIGN_SHOTS=before or DESIGN_SHOTS=after names the set. */
const SET = process.env.DESIGN_SHOTS;
test.skip(!SET, "Set DESIGN_SHOTS=before or DESIGN_SHOTS=after to write docs/screenshots/design.");

interface Fixture {
  user: TestUser;
  /** A user with an empty cart and no orders, for the empty states. */
  emptyUser: TestUser;
  productId: number;
  orderId: number;
}

let fixture: Fixture;

test.beforeAll(async ({ request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await putInCart(request, user, product.id, 1);
  fixture = { user, emptyUser: await createUser(request), productId: product.id, orderId };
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
  /** The state only exists in one layout: "더 보기" is the mobile feed's load-more control. */
  only?: "mobile";
}

const SHOTS: Shot[] = [
  { name: "product-list", path: () => "/", signedIn: false },
  { name: "product-detail", path: () => `/products/${fixture.productId}`, signedIn: true },
  { name: "cart", path: () => "/cart", signedIn: true },
  { name: "empty-cart", path: () => "/cart", signedIn: true, empty: true },
  { name: "checkout", path: () => "/checkout", signedIn: true },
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
];

for (const [device, use] of [
  ["mobile-dark", { ...MOBILE, colorScheme: "dark" }],
  ["desktop-light", { ...DESKTOP, colorScheme: "light" }],
] as const) {
  test.describe(device, () => {
    test.use(use);
    for (const shot of SHOTS) {
      if (shot.only === "mobile" && device !== "mobile-dark") continue;
      test(`design shot: ${shot.name} on ${device}`, async ({ page, context }) => {
        if (shot.signedIn) await signIn(context, shot.empty ? fixture.emptyUser : fixture.user);
        await shot.route?.(page);
        await page.goto(shot.path());
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await shot.prepare?.(page);
        // Lazy product images may still be decoding when the shot is taken.
        await page
          .waitForFunction(() => Array.from(document.images).every((image) => image.complete), null, { timeout: 5_000 })
          .catch(() => {});
        await page.screenshot({ path: `docs/screenshots/design/${SET}-${shot.name}-${device}.png` });
      });
    }
  });
}
