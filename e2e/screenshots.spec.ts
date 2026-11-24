import { expect, test } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, MOBILE, putInCart, signIn } from "./support";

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
