import { expect, test, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, MOBILE, putInCart, signIn, type TestUser } from "./support";

/** Before and after shots for docs/ux-audit.md. UX_SHOTS=before or UX_SHOTS=after names the set. */
const SET = process.env.UX_SHOTS;
test.skip(!SET, "Set UX_SHOTS=before or UX_SHOTS=after to refresh docs/screenshots/ux.");

interface Fixture {
  user: TestUser;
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
  fixture = { user, productId: product.id, orderId };
});

interface Shot {
  name: string;
  path: () => string;
  signedIn: boolean;
  prepare?: (page: Page) => Promise<void>;
}

const SHOTS: Shot[] = [
  { name: "product-list", path: () => "/", signedIn: false },
  { name: "product-detail", path: () => `/products/${fixture.productId}`, signedIn: true },
  {
    name: "product-detail-added",
    path: () => `/products/${fixture.productId}`,
    signedIn: true,
    prepare: async (page) => {
      await page.getByLabel("수량").selectOption("2");
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      const toast = page.getByRole("region", { name: "알림" }).locator("[popover]");
      await expect(toast).toContainText("장바구니에 2개를 담았습니다.");
      await toast.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
    },
  },
  { name: "cart", path: () => "/cart", signedIn: true },
  { name: "checkout", path: () => "/checkout", signedIn: true },
  { name: "orders", path: () => "/orders", signedIn: true },
  { name: "order-detail", path: () => `/orders/${fixture.orderId}`, signedIn: true },
  { name: "login", path: () => "/login", signedIn: false },
  { name: "signup", path: () => "/signup", signedIn: false },
  { name: "not-found", path: () => "/no-such-page", signedIn: false },
];

for (const [device, use] of [
  ["mobile", MOBILE],
  ["desktop", DESKTOP],
] as const) {
  test.describe(device, () => {
    test.use(use);
    for (const shot of SHOTS) {
      test(`ux shot: ${shot.name} on ${device}`, async ({ page, context }) => {
        if (shot.signedIn) await signIn(context, fixture.user);
        await page.goto(shot.path());
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await shot.prepare?.(page);
        await page.screenshot({ path: `docs/screenshots/ux/${shot.name}-${device}-${SET}.png` });
      });
    }
  });
}
