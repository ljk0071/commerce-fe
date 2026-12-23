import { expect, test } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, hydrated, putInCart, signIn } from "./support";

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

test("orders: the browser writes the order time as the server did, so the page is not drawn again", async ({ page, context, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  await createOrderViaApi(request, user);
  await signIn(context, user);
  // React reports different text as a minified error in the production build.
  const reactErrors: string[] = [];
  page.on("pageerror", (error) => {
    if (error.message.includes("React error")) reactErrors.push(error.message);
  });
  await page.goto("/orders");

  const time = page.locator("article time");
  await hydrated(time);
  await expect(time).toHaveText(/^\d{4}\. \d{1,2}\. \d{1,2}\. 오[전후] \d{1,2}:\d{2}$/);
  expect(reactErrors).toEqual([]);
});
