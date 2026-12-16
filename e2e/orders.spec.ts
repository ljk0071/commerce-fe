import { expect, test } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, putInCart, signIn } from "./support";

test.use(DESKTOP);

test("orders: the status chip stays in the same place on every row, whatever the amount", async ({ page, context, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 5);
  // One small order and one five times larger, so the two amounts differ in length.
  for (const quantity of [1, 5]) {
    await putInCart(request, user, product.id, quantity);
    await createOrderViaApi(request, user);
  }
  await signIn(context, user);
  await page.goto("/orders");

  const chips = page.locator("article").getByText("결제 대기", { exact: true });
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(1)).toBeVisible();
  const [first, second] = await Promise.all([chips.nth(0).boundingBox(), chips.nth(1).boundingBox()]);
  expect(first?.x).toBeCloseTo(second?.x ?? 0, 0);
});
