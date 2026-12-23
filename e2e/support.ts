import { expect, type APIRequestContext, type APIResponse, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { API_BASE_URL, APP_URL, MAIL_URL } from "./env";

export const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } as const;
/**
 * The scale is set because the webkit project is an iPhone 13, whose 3 would draw this viewport at 3840x2400. On the
 * macOS CI runner (3 cores, 7 GB) that made seven tests a run take over 9 seconds, near the timeouts; at 1, about one.
 */
export const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } as const;

/** Safari's Tab skips links and buttons unless the reader turns that on; Option+Tab reaches them, as its users do. */
export const tabKey = (browserName: string) => (browserName === "webkit" ? "Alt+Tab" : "Tab");

const api = (path: string) => `${API_BASE_URL}/api/v1${path}`;

/** A user and the backend session their signup started: the SESSION and XSRF-TOKEN cookies. */
export interface TestUser {
  email: string;
  password: string;
  session: string;
  xsrf: string;
}

/** The value a response sets for the named cookie. */
function setCookie(response: APIResponse, name: string): string | undefined {
  const header = response.headersArray().findLast((h) => h.name.toLowerCase() === "set-cookie" && h.value.startsWith(`${name}=`));
  return header?.value.split(";")[0]!.slice(name.length + 1);
}

/** A CSRF token for the backend: the one the request context holds, which any API answer gives it. */
export async function xsrfToken(request: APIRequestContext): Promise<string> {
  await request.get(api("/categories"));
  const host = new URL(API_BASE_URL).hostname;
  const token = (await request.storageState()).cookies.find((c) => c.name === "XSRF-TOKEN" && c.domain === host)?.value;
  if (!token) throw new Error("the backend gave no XSRF-TOKEN cookie");
  return token;
}

/** The text of the newest mail to an address, once it says what is expected. */
export async function mailTo(request: APIRequestContext, email: string, expected: RegExp): Promise<string> {
  let text = "";
  await expect
    .poll(async () => {
      const mail = await request.get(`${MAIL_URL}/view/latest.txt`, { params: { query: `to:${email}` } });
      return (text = mail.ok() ? await mail.text() : "");
    })
    .toMatch(expected);
  return text;
}

/** The path and token of the link mailed to an address. Its origin is the backend's setting, not this run's app. */
export async function mailedLink(request: APIRequestContext, email: string, path: "/signup" | "/password-reset"): Promise<string> {
  const link = new RegExp(`${path}\\?token=[\\w-]+`);
  return link.exec(await mailTo(request, email, link))![0];
}

/**
 * Signs up a fresh user through the backend, so tests never share a cart or order history. The signup sends only
 * the CSRF cookie: a SESSION left in the context by an earlier signup would be taken over by this login.
 */
export async function createUser(request: APIRequestContext): Promise<TestUser> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  const password = "e2e-password-1";
  const xsrf = await xsrfToken(request);
  const headers = { Cookie: `XSRF-TOKEN=${xsrf}`, "X-XSRF-TOKEN": xsrf };
  expect((await request.post(api("/auth/signup/email"), { headers, data: { email } })).status()).toBe(202);
  const token = new URLSearchParams((await mailedLink(request, email, "/signup")).split("?")[1]).get("token");
  const response = await request.post(api("/auth/signup"), {
    headers,
    data: { token, password, name: "테스트 사용자" },
  });
  expect(response.status()).toBe(201);
  return { email, password, session: setCookie(response, "SESSION")!, xsrf: setCookie(response, "XSRF-TOKEN")! };
}

/** Puts the user's backend cookies in the browser, as a login through the UI would. */
export async function signIn(context: BrowserContext, user: TestUser) {
  await context.addCookies([
    { name: "SESSION", value: user.session, url: APP_URL, httpOnly: true, sameSite: "Lax" },
    { name: "XSRF-TOKEN", value: user.xsrf, url: APP_URL, sameSite: "Lax" },
  ]);
}

/** The headers the user's browser sends the backend: its cookies, and the CSRF token in X-XSRF-TOKEN. */
const as = (user: TestUser) => ({ Cookie: `SESSION=${user.session}; XSRF-TOKEN=${user.xsrf}`, "X-XSRF-TOKEN": user.xsrf });

interface ProductDetail {
  id: string;
  name: string;
  price: { amount: number };
  stockQuantity: number;
  maxPerOrder: number;
  category: { id: string; slug: string; name: string };
}

/** Finds a product to buy: one with plenty of stock, or one whose stock is below its per-order limit. */
export async function findProduct(
  request: APIRequestContext,
  wanted: (product: ProductDetail) => boolean,
): Promise<ProductDetail> {
  for (let page = 0; page < 10; page++) {
    const list = await request.get(api(`/products?size=60&page=${page}`));
    const { content } = (await list.json()) as { content: { id: string }[] };
    for (const { id } of content) {
      const detail = (await (await request.get(api(`/products/${id}`))).json()) as ProductDetail;
      if (wanted(detail)) return detail;
    }
    if (content.length < 60) break;
  }
  throw new Error("no product matches the test's needs");
}

export async function putInCart(request: APIRequestContext, user: TestUser, productId: string, quantity: number) {
  const response = await request.put(api(`/cart/items/${productId}`), {
    headers: as(user),
    data: { quantity },
  });
  expect(response.status()).toBe(200);
}

export async function getCartViaApi(request: APIRequestContext, user: TestUser) {
  const response = await request.get(api("/cart"), { headers: as(user) });
  expect(response.status()).toBe(200);
  return (await response.json()) as {
    items: { productId: string; quantity: number }[];
    subtotal: { amount: number };
    freeShippingThreshold: { amount: number };
  };
}

export async function createOrderViaApi(request: APIRequestContext, user: TestUser): Promise<string> {
  const response = await request.post(api("/orders"), {
    headers: { ...as(user), "Idempotency-Key": crypto.randomUUID() },
    data: { shippingAddress: { recipient: "김테스트", phone: "010-1234-5678", postalCode: "06236", address1: "서울시 강남구 테헤란로 1" } },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

export interface CheckoutViaApi {
  tossOrderId: string;
  amount: { amount: number };
}

/** startPaymentCheckout as the payment page calls it: the Toss order id and amount the widget gets. */
export async function checkoutViaApi(request: APIRequestContext, user: TestUser, orderId: string): Promise<CheckoutViaApi> {
  const response = await request.post(api(`/orders/${orderId}/payment/checkout`), { headers: as(user) });
  expect(response.status()).toBe(200);
  return (await response.json()) as CheckoutViaApi;
}

export async function getOrderViaApi(request: APIRequestContext, user: TestUser, orderId: string) {
  const response = await request.get(api(`/orders/${orderId}`), { headers: as(user) });
  expect(response.status()).toBe(200);
  return (await response.json()) as { status: string; payment: { approvedAt: string } | null };
}

export async function confirmViaApi(
  request: APIRequestContext,
  user: TestUser,
  orderId: string,
  idempotencyKey: string,
  body: { paymentKey: string; tossOrderId: string; amount: number },
) {
  return request.post(api(`/orders/${orderId}/payment/confirm`), {
    headers: { ...as(user), "Idempotency-Key": idempotencyKey },
    data: body,
  });
}

export async function cancelOrderViaApi(request: APIRequestContext, user: TestUser, orderId: string) {
  const response = await request.post(api(`/orders/${orderId}/cancel`), {
    headers: as(user),
  });
  expect(response.status()).toBe(200);
}

export async function orderCount(request: APIRequestContext, user: TestUser): Promise<number> {
  const response = await request.get(api("/orders?size=1"), { headers: as(user) });
  return ((await response.json()) as { page: { totalElements: number } }).page.totalElements;
}

/** Product ids currently rendered in the full product list, in order. The home's curated rows are not it. */
export async function listedProductIds(page: Page): Promise<string[]> {
  return page
    .locator('#all-products ul[role="list"] article h2 a')
    .evaluateAll((links) => links.map((link) => new URL((link as HTMLAnchorElement).href).pathname.split("/").pop()!));
}

/**
 * Waits until React has hydrated the element, so a click reaches its client handler. Before that a link click is a
 * full page load, and a test about what the client does in between (a dimmed list, a chosen category) sees nothing;
 * the macOS runner's WebKit is slow enough to click first. React marks each hydrated element with __reactProps$.
 */
export async function hydrated(locator: Locator) {
  await expect.poll(() => locator.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps$")))).toBe(true);
}

/** Holds the next Server Action POST; the returned function lets it go on. */
export async function holdNextAction(page: Page) {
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
