import { expect, test, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, putInCart, signIn } from "./support";

/**
 * A change made right after a page was opened by a click that beat its prefetch. Next.js 16.5 then drops the page
 * the action sends back, and the screen kept the old order status or quantity although the backend had changed it
 * (useRefreshingActionState). The click lands at once, as a quick shopper's does; without the fix about one in four
 * runs failed.
 */
test.use(DESKTOP);

const orderStatus = (page: Page) => page.getByRole("main").locator("[data-status]");

test("refresh: an order opened from the list at once shows it cancelled after the cancel", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await signIn(page.context(), user);
  await page.goto("/orders");
  await page.locator(`a[href="/orders/${orderId}"]`).first().click();
  await expect(page).toHaveURL(`/orders/${orderId}`);
  await page.getByRole("button", { name: "주문 취소", exact: true }).click();
  await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
  await expect(orderStatus(page)).toHaveAttribute("data-status", "CANCELLED");
});

test("refresh: a cart opened from the header at once shows the new quantity", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20 && p.maxPerOrder >= 3);
  await putInCart(request, user, product.id, 1);
  await signIn(page.context(), user);
  await page.goto("/orders");
  await page.getByRole("banner").getByRole("link", { name: /장바구니/ }).click();
  await expect(page).toHaveURL("/cart");
  await page.getByRole("button", { name: `${product.name} 수량 늘리기` }).click();
  await expect(page.getByRole("main").getByRole("article").filter({ hasText: product.name })).toContainText("수량 2개");
});
