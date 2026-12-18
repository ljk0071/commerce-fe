import { expect, test, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, DESKTOP, findProduct, putInCart, signIn } from "./support";

/**
 * A change the server takes a moment to finish shows a spinner where it was asked for. Each test holds the page's
 * Server Action request until the spinner has been seen, then lets it through.
 */
test.use(DESKTOP);

/** Holds the next Server Action POST; the returned function lets it go on. */
async function holdNextAction(page: Page) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    await released;
    await route.fallback();
  });
  return release;
}

test("busy: 주문 취소 shows a spinner until the refund is done", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await signIn(page.context(), user);
  await page.goto(`/orders/${orderId}`);
  const release = await holdNextAction(page);
  await page.getByRole("button", { name: "주문 취소", exact: true }).click();
  await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
  await expect(page.getByRole("progressbar", { name: "주문을 취소하는 중" })).toBeVisible();
  release();
  await expect(page.getByRole("main").locator("[data-status]")).toHaveAttribute("data-status", "CANCELLED");
  await expect(page.getByRole("progressbar", { name: "주문을 취소하는 중" })).toHaveCount(0);
});

test("busy: a cart quantity change shows a spinner on the number", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20 && p.maxPerOrder >= 3);
  await putInCart(request, user, product.id, 1);
  await signIn(page.context(), user);
  await page.goto("/cart");
  const release = await holdNextAction(page);
  await page.getByRole("button", { name: `${product.name} 수량 늘리기` }).click();
  await expect(page.getByRole("progressbar", { name: "수량을 바꾸는 중" })).toBeVisible();
  release();
  await expect(page.getByRole("main").getByRole("article").filter({ hasText: product.name })).toContainText("수량 2개");
  await expect(page.getByRole("progressbar", { name: "수량을 바꾸는 중" })).toHaveCount(0);
});

test("busy: 로그아웃 shows a spinner until the session ends", async ({ page, request }) => {
  const user = await createUser(request);
  await signIn(page.context(), user);
  await page.goto("/");
  const release = await holdNextAction(page);
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("progressbar", { name: "로그아웃하는 중" })).toBeVisible();
  release();
  await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();
});
