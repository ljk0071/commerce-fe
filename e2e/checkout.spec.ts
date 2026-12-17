import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cancelOrderViaApi,
  createOrderViaApi,
  createUser,
  DESKTOP,
  findProduct,
  getCartViaApi,
  orderCount,
  putInCart,
  signIn,
  tabKey,
} from "./support";

test.use(DESKTOP);

const ADDRESS = {
  "받는 분": "김테스트",
  "휴대폰 번호": "010-1234-5678",
  우편번호: "06236",
  주소: "서울시 강남구 테헤란로 1",
} as const;

const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

async function fillAddress(page: Page) {
  for (const [label, value] of Object.entries(ADDRESS)) await field(page, label).fill(value);
}

const orderStatus = (page: Page) => page.getByRole("main").locator("[data-status]");

test("checkout: add to cart, place order, cancel shows CANCELLED", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);

  await page.goto(`/products/${product.id}`);
  await page.getByLabel("수량").selectOption("2");
  await page.getByRole("button", { name: "장바구니 담기" }).click();
  await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 2개를 담았습니다.");
  await page.getByRole("region", { name: "알림" }).getByRole("link", { name: "장바구니 보기" }).click();

  await expect(page.getByRole("main").getByRole("article")).toContainText(product.name);
  await page.getByRole("link", { name: /주문하기/ }).click();
  await fillAddress(page);
  await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
  const orderId = new URL(page.url()).pathname.split("/").pop();
  await expect(page.getByRole("link", { name: "결제하기" })).toHaveAttribute("href", `/orders/${orderId}/payment`);

  await page.getByRole("button", { name: "주문 취소", exact: true }).click();
  await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
  await expect(orderStatus(page)).toHaveAttribute("data-status", "CANCELLED");
  await expect(orderStatus(page)).toHaveText("주문 취소");
  await expect(page.getByRole("button", { name: "주문 취소", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "결제하기" })).toHaveCount(0);
});

test("checkout: double submit creates exactly one order", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);

  await page.goto("/checkout");
  await fillAddress(page);
  await page.getByRole("button", { name: "주문하고 결제 단계로" }).evaluate((button: HTMLButtonElement) => {
    button.form!.requestSubmit(button);
    button.form!.requestSubmit(button);
  });

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  expect(await orderCount(request, user)).toBe(1);
});

async function tabTo(page: Page, target: Locator, browserName: string) {
  for (let presses = 0; presses < 80; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press(tabKey(browserName));
  }
  throw new Error("Tab never reached the element");
}

test("checkout: keyboard-only path from cart to a placed order", async ({ page, context, request, browserName }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);

  await page.goto("/cart");
  await tabTo(page, page.getByRole("link", { name: /주문하기/ }), browserName);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/checkout");

  for (const [label, value] of Object.entries(ADDRESS)) {
    await tabTo(page, field(page, label), browserName);
    await page.keyboard.type(value);
  }
  await tabTo(page, page.getByRole("button", { name: "주문하고 결제 단계로" }), browserName);
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
  await tabTo(page, page.getByRole("link", { name: "결제하기" }), browserName);
});

const won = (amount: number) => `${new Intl.NumberFormat("ko-KR").format(amount)}원`;

test("cart: the free-shipping hint uses Cart.freeShippingThreshold", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const { freeShippingThreshold } = await getCartViaApi(request, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20 && item.price.amount < freeShippingThreshold.amount);
  await putInCart(request, user, product.id, 1);
  const { subtotal } = await getCartViaApi(request, user);

  await page.goto("/cart");

  await expect(page.getByRole("region", { name: "결제 예정 금액" })).toContainText(
    `${won(freeShippingThreshold.amount)} 이상 무료 배송까지 ${won(freeShippingThreshold.amount - subtotal.amount)} 남았습니다.`,
  );
});

test("cart: ticked lines are removed together by 선택 삭제", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const picked: Awaited<ReturnType<typeof findProduct>>[] = [];
  for (let i = 0; i < 3; i++) {
    picked.push(await findProduct(request, (item) => item.stockQuantity >= 20 && !picked.some((p) => p.id === item.id)));
  }
  for (const product of picked) await putInCart(request, user, product.id, 1);
  const [first, second, third] = picked as [(typeof picked)[0], (typeof picked)[0], (typeof picked)[0]];

  await page.goto("/cart");
  const main = page.getByRole("main");
  const remove = main.getByRole("button", { name: "선택 삭제" });
  await expect(main).toContainText("3개 중 0개 선택");
  await expect(remove).toHaveAttribute("aria-disabled", "true");
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(main.getByRole("article")).toHaveCount(3);
  await expect(main.getByRole("alert")).toHaveCount(0);

  await main.getByRole("checkbox", { name: `${first.name} 선택`, exact: true }).check();
  await main.getByRole("checkbox", { name: `${third.name} 선택`, exact: true }).check();
  await expect(main).toContainText("3개 중 2개 선택");
  await remove.click();
  // The two ticked lines fade together before they leave; the unticked one stays as it is.
  await expect(main.locator("article[data-leaving]")).toHaveCount(2);
  await expect(main.getByRole("article").filter({ hasText: second.name })).not.toHaveAttribute("data-leaving");

  await expect(main.getByRole("article")).toHaveCount(1);
  await expect(main.getByRole("article")).toContainText(second.name);
  expect((await getCartViaApi(request, user)).items.map((item: { productId: string }) => item.productId)).toEqual([second.id]);
  await expect(main).toContainText("1개 중 0개 선택");

  await main.getByRole("button", { name: "전체 선택" }).click();
  await expect(main.getByRole("checkbox", { name: `${second.name} 선택`, exact: true })).toBeChecked();
  await main.getByRole("button", { name: "전체 해제" }).click();
  await expect(main.getByRole("checkbox", { name: `${second.name} 선택`, exact: true })).not.toBeChecked();
  await main.getByRole("button", { name: "전체 선택" }).click();
  await remove.click();
  await expect(main.getByText("장바구니가 비어 있습니다.")).toBeVisible();
});

test("cart: a line removed with 삭제 fades out, then leaves", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);

  await page.goto("/cart");
  const line = page.getByRole("main").getByRole("article");
  await expect(line).not.toHaveAttribute("data-leaving");
  await page.getByRole("button", { name: `삭제 ${product.name}` }).click();

  await expect(line).toHaveAttribute("data-leaving", "true");
  await expect.poll(() => line.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.5);
  await expect(page.getByRole("main").getByText("장바구니가 비어 있습니다.")).toBeVisible();
});

test.describe.serial("stock limits", () => {
  test("cart: the + button stops at maxQuantity when stock is below maxPerOrder", async ({ page, context, request }) => {
    const user = await createUser(request);
    await signIn(context, user);
    const product = await findProduct(request, (item) => item.stockQuantity >= 1 && item.stockQuantity < item.maxPerOrder);
    await putInCart(request, user, product.id, product.stockQuantity);

    await page.goto("/cart");
    const line = page.getByRole("main").getByRole("article");
    const more = page.getByRole("button", { name: `${product.name} 수량 늘리기` });
    await expect(more).toHaveAttribute("aria-disabled", "true");
    await expect(more).toHaveAccessibleDescription(`최대 ${product.stockQuantity}개까지 담을 수 있습니다.`);
    await more.focus();
    await page.keyboard.press("Enter");

    await expect(line).toContainText(`수량 ${product.stockQuantity}개`);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("cart: stock taken after the cart loaded shows OUT_OF_STOCK and the new limit", async ({ page, context, request }) => {
    const product = await findProduct(
      request,
      (item) => item.stockQuantity >= 2 && item.maxPerOrder >= 2 && item.stockQuantity - 1 <= item.maxPerOrder,
    );
    const buyer = await createUser(request);
    const rival = await createUser(request);
    await signIn(context, buyer);
    await putInCart(request, buyer, product.id, 1);

    await page.goto("/cart");
    const more = page.getByRole("button", { name: `${product.name} 수량 늘리기` });
    await expect(more).not.toHaveAttribute("aria-disabled");
    await putInCart(request, rival, product.id, product.stockQuantity - 1);
    const rivalOrder = await createOrderViaApi(request, rival);
    await more.click();

    await expect(page.getByRole("main").getByRole("alert")).toContainText("재고");
    await expect(page.getByRole("main").getByRole("article")).toContainText("수량 1개");
    await expect(more).toHaveAttribute("aria-disabled", "true");
    await expect(more).toHaveAccessibleDescription("최대 1개까지 담을 수 있습니다.");

    await cancelOrderViaApi(request, rival, rivalOrder);
  });

  test("checkout: ordering more than the remaining stock shows the OUT_OF_STOCK message", async ({
    page,
    context,
    request,
  }) => {
    const product = await findProduct(request, (item) => item.stockQuantity >= 1 && item.stockQuantity <= item.maxPerOrder);
    const buyer = await createUser(request);
    const rival = await createUser(request);
    await signIn(context, buyer);
    await putInCart(request, buyer, product.id, product.stockQuantity);
    await putInCart(request, rival, product.id, product.stockQuantity);
    const rivalOrder = await createOrderViaApi(request, rival);

    await page.goto("/checkout");
    await fillAddress(page);
    await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toContainText("재고");
    await expect(page.getByRole("link", { name: "장바구니에서 수량 바꾸기" })).toBeVisible();
    expect(await orderCount(request, buyer)).toBe(0);

    await cancelOrderViaApi(request, rival, rivalOrder);
  });
});
