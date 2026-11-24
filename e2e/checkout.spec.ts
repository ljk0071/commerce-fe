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

test("checkout: add to cart, place order, pay shows PAID, cancel shows CANCELLED", async ({ page, context, request }) => {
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

  await expect(page).toHaveURL(/\/orders\/\d+$/);
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
  await page.getByRole("button", { name: "결제하기" }).click();
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
  await expect(orderStatus(page)).toHaveText("결제 완료");
  await expect(page.getByRole("button", { name: "결제하기" })).toHaveCount(0);

  await page.getByRole("button", { name: "주문 취소", exact: true }).click();
  await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
  await expect(orderStatus(page)).toHaveAttribute("data-status", "CANCELLED");
  await expect(orderStatus(page)).toHaveText("주문 취소");
  await expect(page.getByRole("button", { name: "주문 취소", exact: true })).toHaveCount(0);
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

  await expect(page).toHaveURL(/\/orders\/\d+$/);
  expect(await orderCount(request, user)).toBe(1);
});

async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 80; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never reached the element");
}

test("checkout: keyboard-only path from cart to a placed order", async ({ page, context, request }) => {
  const user = await createUser(request);
  await signIn(context, user);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);

  await page.goto("/cart");
  await tabTo(page, page.getByRole("link", { name: /주문하기/ }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/checkout");

  for (const [label, value] of Object.entries(ADDRESS)) {
    await tabTo(page, field(page, label));
    await page.keyboard.type(value);
  }
  await tabTo(page, page.getByRole("button", { name: "주문하고 결제 단계로" }));
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/orders\/\d+$/);
  await tabTo(page, page.getByRole("button", { name: "결제하기" }));
  await page.keyboard.press("Enter");
  await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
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
