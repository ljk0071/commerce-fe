import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { API_BASE_URL, APP_URL } from "./env";

export const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } as const;
export const DESKTOP = { viewport: { width: 1280, height: 800 } } as const;

const api = (path: string) => `${API_BASE_URL}/api/v1${path}`;

export interface TestUser {
  email: string;
  password: string;
  token: string;
}

/** Signs up a fresh user through the backend, so tests never share a cart or order history. */
export async function createUser(request: APIRequestContext): Promise<TestUser> {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const password = "e2e-password-1";
  const response = await request.post(api("/auth/signup"), { data: { email, password, name: "테스트 사용자" } });
  expect(response.status()).toBe(201);
  const { accessToken } = (await response.json()) as { accessToken: string };
  return { email, password, token: accessToken };
}

/** Puts the user's token in the httpOnly session cookie, as a login through the UI would. */
export async function signIn(context: BrowserContext, user: TestUser) {
  await context.addCookies([{ name: "session", value: user.token, url: APP_URL, httpOnly: true, sameSite: "Lax" }]);
}

interface ProductDetail {
  id: number;
  name: string;
  price: { amount: number };
  stockQuantity: number;
  maxPerOrder: number;
}

/** Finds a product to buy: one with plenty of stock, or one whose stock is below its per-order limit. */
export async function findProduct(
  request: APIRequestContext,
  wanted: (product: ProductDetail) => boolean,
): Promise<ProductDetail> {
  for (let page = 0; page < 10; page++) {
    const list = await request.get(api(`/products?size=60&page=${page}`));
    const { content } = (await list.json()) as { content: { id: number }[] };
    for (const { id } of content) {
      const detail = (await (await request.get(api(`/products/${id}`))).json()) as ProductDetail;
      if (wanted(detail)) return detail;
    }
    if (content.length < 60) break;
  }
  throw new Error("no product matches the test's needs");
}

export async function putInCart(request: APIRequestContext, user: TestUser, productId: number, quantity: number) {
  const response = await request.put(api(`/cart/items/${productId}`), {
    headers: { Authorization: `Bearer ${user.token}` },
    data: { quantity },
  });
  expect(response.status()).toBe(200);
}

export async function getCartViaApi(request: APIRequestContext, user: TestUser) {
  const response = await request.get(api("/cart"), { headers: { Authorization: `Bearer ${user.token}` } });
  expect(response.status()).toBe(200);
  return (await response.json()) as {
    items: { productId: number; quantity: number }[];
    subtotal: { amount: number };
    freeShippingThreshold: { amount: number };
  };
}

export async function createOrderViaApi(request: APIRequestContext, user: TestUser): Promise<number> {
  const response = await request.post(api("/orders"), {
    headers: { Authorization: `Bearer ${user.token}`, "Idempotency-Key": crypto.randomUUID() },
    data: { shippingAddress: { recipient: "김테스트", phone: "010-1234-5678", postalCode: "06236", address1: "서울시 강남구 테헤란로 1" } },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { id: number }).id;
}

export interface CheckoutViaApi {
  tossOrderId: string;
  amount: { amount: number };
}

/** startPaymentCheckout as the payment page calls it: the Toss order id and amount the widget gets. */
export async function checkoutViaApi(request: APIRequestContext, user: TestUser, orderId: number): Promise<CheckoutViaApi> {
  const response = await request.post(api(`/orders/${orderId}/payment/checkout`), { headers: { Authorization: `Bearer ${user.token}` } });
  expect(response.status()).toBe(200);
  return (await response.json()) as CheckoutViaApi;
}

export async function getOrderViaApi(request: APIRequestContext, user: TestUser, orderId: number) {
  const response = await request.get(api(`/orders/${orderId}`), { headers: { Authorization: `Bearer ${user.token}` } });
  expect(response.status()).toBe(200);
  return (await response.json()) as { status: string; payment: { approvedAt: string } | null };
}

export async function confirmViaApi(
  request: APIRequestContext,
  user: TestUser,
  orderId: number,
  idempotencyKey: string,
  body: { paymentKey: string; tossOrderId: string; amount: number },
) {
  return request.post(api(`/orders/${orderId}/payment/confirm`), {
    headers: { Authorization: `Bearer ${user.token}`, "Idempotency-Key": idempotencyKey },
    data: body,
  });
}

export async function cancelOrderViaApi(request: APIRequestContext, user: TestUser, orderId: number) {
  const response = await request.post(api(`/orders/${orderId}/cancel`), {
    headers: { Authorization: `Bearer ${user.token}` },
  });
  expect(response.status()).toBe(200);
}

export async function orderCount(request: APIRequestContext, user: TestUser): Promise<number> {
  const response = await request.get(api("/orders?size=1"), { headers: { Authorization: `Bearer ${user.token}` } });
  return ((await response.json()) as { page: { totalElements: number } }).page.totalElements;
}

/** Product ids currently rendered in the full product list, in order. The home's curated rows are not it. */
export async function listedProductIds(page: Page): Promise<number[]> {
  return page
    .locator('#all-products ul[role="list"] article h2 a')
    .evaluateAll((links) => links.map((link) => Number(new URL((link as HTMLAnchorElement).href).pathname.split("/").pop())));
}
