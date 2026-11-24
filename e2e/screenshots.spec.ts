import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, MOBILE, putInCart, signIn } from "./support";

/** Opens the payment page of a new order with the real Toss widget, which the mock's docs test client key draws. */
async function openPayment(page: Page, request: APIRequestContext) {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);
  await putInCart(request, user, product.id, 2);
  const orderId = await createOrderViaApi(request, user);
  await signIn(page.context(), user);
  await page.goto(`/orders/${orderId}/payment`);
  await expect(page.getByRole("button", { name: /결제하기$/ })).not.toHaveAttribute("aria-disabled", { timeout: 30_000 });
  // Toss paints the terms frame only while it is in view, so the viewport grows to the whole page instead of scrolling.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: page.viewportSize()!.width, height });
  await expect(page.frameLocator("#payment-agreement iframe").getByText(/\[필수\]/).first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1_000);
}

test.skip(!process.env.UPDATE_SCREENSHOTS, "Set UPDATE_SCREENSHOTS=1 to refresh docs/screenshots.");

test.describe("mobile", () => {
  test.use(MOBILE);
  test("screenshot: product list on mobile", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/product-list-mobile.png" });
  });
});

test.describe("mobile dark", () => {
  test.use({ ...MOBILE, colorScheme: "dark" });
  test("screenshot: payment on mobile in dark mode", async ({ page, request }) => {
    await openPayment(page, request);
    await page.screenshot({ path: "docs/screenshots/payment-mobile-dark.png" });
  });

  test("screenshot: login on mobile in dark mode", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/login-mobile-dark.png" });
  });
});

test.describe("desktop", () => {
  test.use(DESKTOP);
  test("screenshot: product list on desktop", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/product-list-desktop.png" });
  });

  test("screenshot: payment on desktop in light mode", async ({ page, request }) => {
    await openPayment(page, request);
    await page.screenshot({ path: "docs/screenshots/payment-desktop-light.png" });
  });

  test("screenshot: login on desktop in light mode", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/login-desktop-light.png" });
  });

  test("screenshot: order detail", async ({ page, context, request }) => {
    const user = await createUser(request);
    const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);
    await putInCart(request, user, product.id, 2);
    const orderId = await createOrderViaApi(request, user);
    await signIn(context, user);
    await page.goto(`/orders/${orderId}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/order-detail.png", fullPage: true });
  });
});
