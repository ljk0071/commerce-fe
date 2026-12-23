import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { API_BASE_URL, USES_MOCK } from "./env";
import { step, watchable, WATCHED } from "./steps";
import {
  cancelOrderViaApi,
  checkoutViaApi,
  confirmViaApi,
  createOrderViaApi,
  createUser,
  DESKTOP,
  findProduct,
  getCartViaApi,
  getOrderViaApi,
  mailedLink,
  mailTo,
  orderCount,
  putInCart,
  signIn,
  type TestUser,
  xsrfToken,
} from "./support";
import { alterSuccessUrl, answerTossTestWindow, fakeToss } from "./toss";

/**
 * What goes wrong, and the edges a shopper can reach: bad input the browser stops, bad input only the backend
 * catches, a dropped session, someone else's order, sold-out stock, a refused card and a refused refund, and the
 * same order changed in two tabs. Each test is a short story with captions, so `npm run tour:edge` can be watched;
 * the normal e2e run goes through them at full speed.
 */

test.use({ ...DESKTOP, launchOptions: { slowMo: WATCHED ? 150 : 0 } });

test.beforeEach(async ({ page }) => {
  await watchable(page);
});

const ADDRESS = {
  "받는 분": "김예외",
  "휴대폰 번호": "01012345678",
  우편번호: "06236",
  주소: "서울시 강남구 테헤란로 1",
} as const;

const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const formAlert = (page: Page) => page.getByRole("main").getByRole("alert");
const orderStatus = (page: Page) => page.getByRole("main").locator("[data-status]");
const payButton = (page: Page) => page.getByRole("button", { name: /결제하기$/ });
const notFoundHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "페이지를 찾을 수 없습니다" });
const productNotFoundHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "상품을 찾을 수 없습니다" });
/** A well-formed UUID that no row has. */
const MISSING_ID = "01a05a43-fc00-7000-8900-000000000001";

const randomIp = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;

/** Stands in for Cloudflare's script, with the token its always-passing test key gives. */
async function fakeTurnstile(page: Page) {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(box, options) {
          box.innerHTML = '<label><input type="checkbox"> 사람입니다</label><input type="hidden" name="' + options["response-field-name"] + '">';
          box.querySelector("label input").onchange = () => { box.lastChild.value = "XXXX.DUMMY.TOKEN.XXXX"; options.callback(box.lastChild.value); };
          window.turnstile.remove = () => box.replaceChildren();
          return "widget";
        },
      };`,
    }),
  );
}

/** False when the browser's own form check refuses the field's value. */
const browserAccepts = (input: Locator) => input.evaluate((element: HTMLInputElement) => element.validity.valid);

/** Turns off the browser's form check, as a client without it would send the form. */
const skipBrowserCheck = (page: Page) => page.locator("main form").first().evaluate((form: HTMLFormElement) => (form.noValidate = true));

async function fillAddress(page: Page, overrides: Partial<Record<keyof typeof ADDRESS, string>> = {}) {
  for (const [label, value] of Object.entries({ ...ADDRESS, ...overrides })) await field(page, label).fill(value);
}

/** Sends the sign-up mail from the screen. */
async function requestSignupMail(page: Page, email: string) {
  await page.goto("/signup");
  await page.getByLabel("이메일").fill(email);
  await page.getByRole("button", { name: "가입 메일 받기" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText(`${email} 주소로 메일을 보냈습니다.`);
}

/** A signed-in shopper with one product in the cart, on the order form. */
async function onCheckout(page: Page, request: APIRequestContext) {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  await signIn(page.context(), user);
  await page.goto("/checkout");
  return user;
}

/** A signed-in shopper with an order waiting for payment. */
async function pendingOrder(page: Page, request: APIRequestContext) {
  const user = await createUser(request);
  const product = await findProduct(request, (p) => p.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await signIn(page.context(), user);
  return { user, orderId };
}

/** Pays on the payment page: through the fake window on the mock, through Toss's test window on a real backend. */
async function payOnPage(page: Page, orderId: string) {
  if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_${Date.now()}` });
  await page.goto(`/orders/${orderId}/payment`);
  await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
  await payButton(page).click();
  if (!USES_MOCK) await answerTossTestWindow(page);
  await expect(page).toHaveURL(`/orders/${orderId}?paid=1`, { timeout: 30_000 });
}

/** Pays an order through the API with the mock's fake Toss, which approves any paymentKey but fail_ ones. */
async function payViaApi(request: APIRequestContext, user: TestUser, orderId: string, paymentKey: string) {
  const { tossOrderId, amount } = await checkoutViaApi(request, user, orderId);
  const paid = await confirmViaApi(request, user, orderId, crypto.randomUUID(), { paymentKey, tossOrderId, amount: amount.amount });
  expect(paid.status()).toBe(200);
}

test.describe("회원가입과 로그인", () => {
  test("edge: the browser stops a malformed email, a short password and an empty name, and no account is made", async ({ page, request }) => {
    const email = `edge-short-${crypto.randomUUID()}@example.com`;
    await step(page, "회원가입: 잘못된 이메일로 메일 받기 누르기", async () => {
      await page.goto("/signup");
      await page.getByLabel("이메일").fill("not-an-email");
      await page.getByRole("button", { name: "가입 메일 받기" }).click();
      expect(await browserAccepts(page.getByLabel("이메일"))).toBe(false);
      await expect(page.getByRole("main").getByRole("status")).toHaveCount(0);
    });
    await step(page, "메일의 링크에서 7자 비밀번호와 빈 이름으로 가입 누르기", async () => {
      await requestSignupMail(page, email);
      await page.goto(await mailedLink(request, email, "/signup"));
      await page.locator("#new-password").fill("short-7");
      await page.getByRole("button", { name: "회원가입", exact: true }).click();
    });
    await step(page, "브라우저가 막아 가입되지 않음", async () => {
      expect(await browserAccepts(page.getByLabel("이름"))).toBe(false);
      expect(await browserAccepts(page.locator("#new-password"))).toBe(false);
      await expect(page).toHaveURL(/\/signup\?token=/);
      await expect(page.getByRole("button", { name: "로그아웃" })).toHaveCount(0);
    });
  });

  test("edge: a name of only spaces sent past the browser check is refused by the backend, next to the field", async ({ page, request }) => {
    const email = `edge-blank-${crypto.randomUUID()}@example.com`;
    let link = "";
    await step(page, "회원가입: 이름에 공백만 넣고 브라우저 검사를 건너뛰어 보내기", async () => {
      await requestSignupMail(page, email);
      link = await mailedLink(request, email, "/signup");
      await page.goto(link);
      await page.getByLabel("이름").fill("   ");
      await page.locator("#new-password").fill("edge-password-1");
      await skipBrowserCheck(page);
      await page.getByRole("button", { name: "회원가입", exact: true }).click();
    });
    await step(page, "백엔드가 거절하고 이름 칸에 오류가 표시됨", async () => {
      await expect(formAlert(page)).toBeVisible();
      await expect(page.getByLabel("이름")).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(link);
      await expect(page.getByRole("button", { name: "로그아웃" })).toHaveCount(0);
    });
    // The form trims the name, so the backend's own rule is checked by a request that does not.
    const xsrf = await xsrfToken(request);
    const direct = await request.post(`${API_BASE_URL}/api/v1/auth/signup`, {
      headers: { Cookie: `XSRF-TOKEN=${xsrf}`, "X-XSRF-TOKEN": xsrf },
      data: { token: new URLSearchParams(link.split("?")[1]).get("token"), password: "edge-password-1", name: " \t\n " },
    });
    expect(direct.status()).toBe(400);
    expect((await direct.json()).errors).toEqual([{ field: "name", message: expect.any(String) }]);
    await step(page, "이름을 고치면 같은 링크로 가입됨", async () => {
      await page.getByLabel("이름").fill("공백 아님");
      await page.locator("#new-password").fill("edge-password-1");
      await page.getByRole("button", { name: "회원가입", exact: true }).click();
      await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    });
  });

  test("edge: signing up with an email already registered looks the same on screen, and only its mailbox is told", async ({ page, request }) => {
    const taken = await createUser(request);
    await step(page, "이미 가입한 이메일로 회원가입", async () => {
      await requestSignupMail(page, taken.email);
    });
    await step(page, "메일에만 이미 가입했다고 적힘", async () => {
      await expect(formAlert(page)).toHaveCount(0);
      expect(await mailTo(request, taken.email, /계정이 이미 있습니다/)).not.toContain("token=");
    });
  });

  test("edge: an email registered from an earlier mail while the form was open says so", async ({ page, request }) => {
    const email = `edge-race-${crypto.randomUUID()}@example.com`;
    let link = "";
    await step(page, "메일을 두 번 받아 두 번째 링크에서 채우기", async () => {
      await requestSignupMail(page, email);
      const first = await mailedLink(request, email, "/signup");
      await requestSignupMail(page, email);
      await expect.poll(async () => (link = await mailedLink(request, email, "/signup"))).not.toBe(first);
      await page.goto(link);
      await page.getByLabel("이름").fill("나중");
      await page.locator("#new-password").fill("edge-password-1");

      const xsrf = await xsrfToken(request);
      const signup = await request.post(`${API_BASE_URL}/api/v1/auth/signup`, {
        headers: { Cookie: `XSRF-TOKEN=${xsrf}`, "X-XSRF-TOKEN": xsrf },
        data: { token: new URLSearchParams(first.split("?")[1]).get("token"), password: "edge-password-1", name: "먼저" },
      });
      expect(signup.status()).toBe(201);
    });
    await step(page, "이미 가입한 이메일이라고 알리고 폼은 그대로", async () => {
      await page.getByRole("button", { name: "회원가입", exact: true }).click();
      await expect(formAlert(page)).toContainText("이미 가입한 이메일입니다.");
      await expect(page.getByLabel("이름")).toHaveValue("나중");
      await expect(page.getByRole("main").getByLabel("이메일")).toHaveValue(email);
    });
  });

  test("edge: a mailed link that was used or never existed says so and leads to a new mail", async ({ page, request }) => {
    const email = `edge-used-${crypto.randomUUID()}@example.com`;
    await step(page, "같은 링크를 두 탭에서 열고 한 탭에서 가입한 뒤 로그아웃하기", async () => {
      await requestSignupMail(page, email);
      const link = await mailedLink(request, email, "/signup");
      const other = await page.context().newPage();
      for (const tab of [page, other]) {
        await tab.goto(link);
        await tab.getByLabel("이름").fill("두 탭");
        await tab.locator("#new-password").fill("edge-password-1");
      }
      await other.getByRole("button", { name: "회원가입", exact: true }).click();
      await other.getByRole("button", { name: "로그아웃" }).click();
      await expect(other.getByRole("button", { name: "로그아웃" })).toHaveCount(0);
      await other.close();
    });
    await step(page, "남은 탭에서 가입을 누르면 끝난 링크라고 알림", async () => {
      await page.getByRole("button", { name: "회원가입", exact: true }).click();
      await expect(formAlert(page)).toContainText("링크가 만료되었거나 이미 사용되었습니다.");
      await expect(formAlert(page)).toBeFocused();
    });
    await step(page, "쓴 링크를 다시 열면 채우기 전에 알림", async () => {
      await page.reload();
    });
    await step(page, "다시 받을 수 있는 안내가 보임", async () => {
      await expect(formAlert(page)).toContainText("링크가 만료되었거나 이미 사용되었습니다.");
      await expect(page.getByLabel("이름")).toHaveCount(0);
      await formAlert(page).getByRole("link", { name: "메일 다시 받기" }).click();
      await expect(page.getByRole("button", { name: "가입 메일 받기" })).toBeVisible();
    });
    await step(page, "비밀번호 재설정의 없는 링크도 같음", async () => {
      await page.goto("/password-reset?token=no-such-token");
      await expect(formAlert(page)).toContainText("링크가 만료되었거나 이미 사용되었습니다.");
      await formAlert(page).getByRole("link", { name: "메일 다시 받기" }).click();
      await expect(page.getByRole("button", { name: "재설정 메일 받기" })).toBeVisible();
    });
  });

  test("edge: asking for a fourth mail in a row says to wait and keeps the email", async ({ page }) => {
    const email = `edge-many-${crypto.randomUUID()}@example.com`;
    await step(page, "가입 메일을 이어서 네 번 요청", async () => {
      await page.goto("/signup");
      await page.getByLabel("이메일").fill(email);
      const main = page.getByRole("main");
      for (const name of ["가입 메일 받기", "메일 다시 받기", "메일 다시 받기", "메일 다시 받기"]) {
        const answered = page.waitForResponse((response) => response.request().method() === "POST");
        await main.getByRole("button", { name }).click();
        await answered;
        await expect(main.locator('button[type="submit"]')).not.toHaveAttribute("aria-disabled");
      }
    });
    await step(page, "잠시 뒤에 하라는 안내, 이메일은 그대로", async () => {
      await expect(formAlert(page)).toContainText("요청이 너무 많습니다.");
      await expect(page.getByLabel("이메일")).toHaveValue(email);
    });
  });

  test("edge: a visitor whose shared IP used up its mails passes a human check and gets the mail", async ({ page, request }) => {
    test.skip(!USES_MOCK, "a local backend allows far more mails per IP and has no Turnstile keys");
    const ip = randomIp();
    const email = `edge-shared-${crypto.randomUUID()}@example.com`;
    // The header Cloudflare sets on what reaches the shop.
    await page.setExtraHTTPHeaders({ "cf-connecting-ip": ip });
    await fakeTurnstile(page);
    await step(page, "같은 IP의 다른 사람들이 가입 메일을 스무 번 요청", async () => {
      const headers = { "X-XSRF-TOKEN": await xsrfToken(request), "X-Forwarded-For": ip };
      for (let n = 0; n < 20; n++) {
        const sent = await request.post(`${API_BASE_URL}/api/v1/auth/signup/email`, { headers, data: { email: `other-${n}-${email}` } });
        expect(sent.status()).toBe(202);
      }
    });
    const main = page.getByRole("main");
    const send = main.getByRole("button", { name: "가입 메일 받기" });
    const human = main.getByRole("checkbox", { name: "사람입니다" });
    await step(page, "막지 않고 사람인지 확인하게 한다", async () => {
      await page.goto("/signup");
      await page.getByLabel("이메일").fill(email);
      await send.click();
      await expect(formAlert(page)).toContainText("사람인지 확인한 뒤 다시 보내 주세요.");
      await expect(human).toBeVisible();
      await expect(page.getByLabel("이메일")).toHaveValue(email);
    });
    await step(page, "확인하면 메일이 온다", async () => {
      await human.check();
      await send.click();
      await expect(main.getByRole("status").filter({ hasText: "메일을 보냈습니다." })).toBeVisible();
      await expect(human).toHaveCount(0);
      await mailedLink(request, email, "/signup");
    });
    await step(page, "확인은 한 번만 쓸 수 있어, 다시 보내면 새로 확인한다", async () => {
      await main.getByRole("button", { name: "메일 다시 받기" }).click();
      await expect(human).toBeVisible();
      await expect(human).not.toBeChecked();
    });
  });

  test("edge: a visitor whose shared IP failed many logins passes a human check and logs in", async ({ page, request }) => {
    test.skip(!USES_MOCK, "a local backend allows far more failed logins per IP and has no Turnstile keys");
    const user = await createUser(request);
    const ip = randomIp();
    await page.setExtraHTTPHeaders({ "cf-connecting-ip": ip });
    await fakeTurnstile(page);
    await step(page, "같은 IP의 다른 사람들이 로그인에 스무 번 실패", async () => {
      const headers = { "X-XSRF-TOKEN": await xsrfToken(request), "X-Forwarded-For": ip };
      for (let n = 0; n < 20; n++) {
        const refused = await request.post(`${API_BASE_URL}/api/v1/auth/login`, { headers, data: { email: `other-${n}-${user.email}`, password: "wrong-password" } });
        expect(refused.status()).toBe(401);
      }
    });
    const main = page.getByRole("main");
    const human = main.getByRole("checkbox", { name: "사람입니다" });
    const logIn = async (password: string) => {
      await main.getByRole("textbox", { name: "비밀번호" }).fill(password);
      await main.getByRole("button", { name: "로그인", exact: true }).click();
    };
    await step(page, "비밀번호가 맞아도 사람인지 확인하게 한다", async () => {
      await page.goto("/login");
      await main.getByLabel("이메일").fill(user.email);
      await logIn(user.password);
      await expect(formAlert(page)).toContainText("사람인지 확인한 뒤 다시 로그인해 주세요.");
      await expect(human).toBeVisible();
    });
    await step(page, "비밀번호를 틀려도 확인할 자리는 남는다", async () => {
      await human.check();
      await logIn("wrong-password");
      await expect(formAlert(page)).toContainText("이메일 또는 비밀번호가 맞지 않습니다.");
      await expect(human).toBeVisible();
      await expect(human).not.toBeChecked();
    });
    await step(page, "확인하고 로그인", async () => {
      await human.check();
      await logIn(user.password);
      await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    });
  });

  test("edge: a session the backend dropped sends the next page to login, and the login returns there", async ({ page, request }) => {
    const user = await createUser(request);
    await signIn(page.context(), user);
    await step(page, "로그인한 상태로 주문 내역 열기", async () => {
      await page.goto("/orders");
      await expect(page.getByRole("heading", { level: 1, name: "주문 내역" })).toBeVisible();
    });
    await step(page, "다른 곳에서 세션이 끝남 (백엔드에서 로그아웃)", async () => {
      const out = await request.post(`${API_BASE_URL}/api/v1/auth/logout`, {
        headers: { Cookie: `SESSION=${user.session}; XSRF-TOKEN=${user.xsrf}`, "X-XSRF-TOKEN": user.xsrf },
      });
      expect(out.status()).toBe(204);
    });
    await step(page, "장바구니로 가면 로그인으로 보내짐", async () => {
      await page.goto("/cart");
      await expect(page).toHaveURL("/login?next=%2Fcart");
    });
    await step(page, "다시 로그인하면 장바구니로 돌아옴", async () => {
      await page.getByLabel("이메일").fill(user.email);
      await page.locator("#current-password").fill(user.password);
      await page.getByRole("button", { name: "로그인", exact: true }).click();
      await expect(page).toHaveURL("/cart");
    });
  });

  test("edge: logging out a session the backend already ended still logs this browser out", async ({ page, request }) => {
    const user = await createUser(request);
    await signIn(page.context(), user);
    await step(page, "로그인한 상태로 홈 열기", async () => {
      await page.goto("/");
      await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    });
    await step(page, "세션이 백엔드에서 끝남 (만료나 다른 곳의 로그아웃), 브라우저에는 SESSION이 남음", async () => {
      const out = await request.post(`${API_BASE_URL}/api/v1/auth/logout`, {
        headers: { Cookie: `SESSION=${user.session}; XSRF-TOKEN=${user.xsrf}`, "X-XSRF-TOKEN": user.xsrf },
      });
      expect(out.status()).toBe(204);
    });
    await step(page, "헤더의 로그아웃을 누르면 로그아웃됨", async () => {
      await page.reload();
      await page.getByRole("button", { name: "로그아웃" }).click();
      await expect(page.getByRole("button", { name: "로그아웃" })).toHaveCount(0);
      expect((await page.context().cookies()).map((c) => c.name)).not.toContain("SESSION");
    });
  });

  test("edge: a login whose next points off the site lands on the front page", async ({ page, request }) => {
    const user = await createUser(request);
    await step(page, "next가 외부 사이트인 로그인 주소 열기", async () => {
      await page.goto(`/login?next=${encodeURIComponent("https://evil.example/steal")}`);
      await page.getByLabel("이메일").fill(user.email);
      await page.locator("#current-password").fill(user.password);
      await page.getByRole("button", { name: "로그인", exact: true }).click();
    });
    await step(page, "외부로 나가지 않고 홈으로", async () => {
      await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
      await expect(page).toHaveURL("/");
    });
  });
});

test.describe("상품과 장바구니", () => {
  test("edge: a sold-out product says so and offers no add", async ({ page, request }) => {
    const soldOut = await findProduct(request, (p) => p.stockQuantity === 0);
    await step(page, `품절 상품 "${soldOut.name}" 열기`, async () => {
      await page.goto(`/products/${soldOut.id}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(soldOut.name);
    });
    await step(page, "품절 안내, 담기 버튼 없음", async () => {
      await expect(page.getByText("품절되어 지금은 담을 수 없습니다.")).toBeVisible();
      await expect(page.getByRole("button", { name: "장바구니 담기" })).toHaveCount(0);
    });
  });

  test("edge: an unknown product and a malformed product id both show the not-found page", async ({ page }) => {
    await step(page, "없는 상품 주소", async () => {
      await page.goto(`/products/${MISSING_ID}`);
      await expect(productNotFoundHeading(page)).toBeVisible();
    });
    await step(page, "형식이 틀린 상품 주소", async () => {
      await page.goto("/products/12345");
      await expect(productNotFoundHeading(page)).toBeVisible();
    });
  });

  test("edge: a search that matches nothing says so and leads back to every product", async ({ page }) => {
    await step(page, "없는 상품명으로 검색", async () => {
      await page.goto("/");
      await page.getByRole("searchbox", { name: "상품 검색" }).fill("존재하지않는상품이름zzz");
      await page.getByRole("button", { name: "검색", exact: true }).click();
    });
    await step(page, "\"조건에 맞는 상품이 없습니다\"와 전체 상품 링크", async () => {
      await expect(page.getByText("조건에 맞는 상품이 없습니다.")).toBeVisible();
      await page.getByRole("link", { name: "전체 상품 보기" }).click();
      await expect(page).toHaveURL("/");
      await expect(page.locator("#all-products article").first()).toBeVisible();
    });
  });
});

test.describe("주문", () => {
  test("edge: an empty cart cannot be ordered", async ({ page, request }) => {
    const user = await createUser(request);
    await signIn(page.context(), user);
    await step(page, "장바구니가 빈 채로 주문서 열기", async () => {
      await page.goto("/checkout");
    });
    await step(page, "주문할 수 없다는 안내, 주문 버튼 없음", async () => {
      await expect(page.getByText("장바구니가 비어 있어 주문할 수 없습니다.")).toBeVisible();
      await expect(page.getByRole("button", { name: "주문하고 결제 단계로" })).toHaveCount(0);
    });
  });

  test("edge: the browser stops a phone and a postal code in the wrong shape, and no order is made", async ({ page, request }) => {
    const user = await onCheckout(page, request);
    await step(page, "휴대폰 번호 \"02-123\", 우편번호 \"123\"으로 주문", async () => {
      await fillAddress(page, { "휴대폰 번호": "02-123", 우편번호: "123" });
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
    });
    await step(page, "브라우저가 막아 주문되지 않음", async () => {
      await expect(page).toHaveURL("/checkout");
      expect(await browserAccepts(field(page, "휴대폰 번호"))).toBe(false);
      expect(await browserAccepts(field(page, "우편번호"))).toBe(false);
      expect(await orderCount(request, user)).toBe(0);
    });
  });

  test("edge: an address the backend refuses comes back as field errors, and no order is made", async ({ page, request }) => {
    const user = await onCheckout(page, request);
    await step(page, "받는 분을 공백만 넣고 브라우저 검사를 건너뛰어 주문", async () => {
      await fillAddress(page, { "받는 분": "   " });
      await skipBrowserCheck(page);
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
    });
    await step(page, "백엔드가 거절하고 받는 분 칸에 오류, 주문은 없음", async () => {
      await expect(formAlert(page)).toBeVisible();
      await expect(field(page, "받는 분")).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL("/checkout");
      expect(await orderCount(request, user)).toBe(0);
    });
    await step(page, "고쳐서 다시 주문하면 됨", async () => {
      await page.locator("main form").first().evaluate((form: HTMLFormElement) => (form.noValidate = false));
      await field(page, "받는 분").fill(ADDRESS["받는 분"]);
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
      await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
      expect(await orderCount(request, user)).toBe(1);
    });
  });

  test("edge: another shopper's order, an unknown order and a malformed id all show the not-found page", async ({ page, request }) => {
    const owner = await pendingOrder(page, request);
    const stranger = await createUser(request);
    await page.context().clearCookies();
    await signIn(page.context(), stranger);
    await step(page, "다른 사람의 주문 주소를 열기", async () => {
      await page.goto(`/orders/${owner.orderId}`);
      await expect(notFoundHeading(page)).toBeVisible();
    });
    await step(page, "다른 사람의 주문 결제 페이지", async () => {
      await page.goto(`/orders/${owner.orderId}/payment`);
      await expect(notFoundHeading(page)).toBeVisible();
    });
    await step(page, "없는 주문, 형식이 틀린 주문 주소", async () => {
      await page.goto(`/orders/${MISSING_ID}`);
      await expect(notFoundHeading(page)).toBeVisible();
      await page.goto("/orders/31");
      await expect(notFoundHeading(page)).toBeVisible();
    });
    expect((await getOrderViaApi(request, owner.user, owner.orderId)).status).toBe("PENDING_PAYMENT");
  });

  test("edge: cancelling an order that another tab already cancelled ends cancelled, without an error", async ({ page, request }) => {
    const { user, orderId } = await pendingOrder(page, request);
    await step(page, "주문 상세를 열어 둠", async () => {
      await page.goto(`/orders/${orderId}`);
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PENDING_PAYMENT");
    });
    await step(page, "그사이 다른 탭에서 주문을 취소함", async () => {
      await cancelOrderViaApi(request, user, orderId);
    });
    await step(page, "이 탭에서도 취소를 누르면 그냥 취소된 상태로", async () => {
      await page.getByRole("button", { name: "주문 취소", exact: true }).click();
      await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
      await expect(orderStatus(page)).toHaveAttribute("data-status", "CANCELLED");
    });
  });
});

test.describe("결제와 환불", () => {
  test("edge: a refused payment keeps the order payable, and paying again succeeds", async ({ page, request }) => {
    const { orderId } = await pendingOrder(page, request);
    // The mock's fake Toss refuses a fail_card_ key as over the limit. Toss's test window cannot be told to refuse, so on
    // a real backend the successUrl comes back with a paymentKey Toss never issued, and Toss's confirm API refuses that.
    if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `fail_card_${Date.now()}` });
    else await alterSuccessUrl(page, (query) => query.set("paymentKey", `tviva_unknown_${Date.now()}`));
    await step(page, USES_MOCK ? "한도 초과 카드로 결제" : "토스 테스트 결제창에서 결제, 돌아올 때 결제 키를 바꿔치기", async () => {
      await page.goto(`/orders/${orderId}/payment`);
      await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
      await payButton(page).click();
      if (!USES_MOCK) await answerTossTestWindow(page);
    });
    await step(page, "토스의 거절 사유가 보이고 주문은 결제 대기 그대로", async () => {
      await expect(page).toHaveURL(new RegExp(`/orders/${orderId}/payment/fail\\?`), { timeout: 30_000 });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("결제하지 못했습니다");
      if (USES_MOCK) await expect(page.getByRole("main")).toContainText("한도초과 혹은 잔액부족");
      await expect(page.getByText(/^오류 코드 [A-Z_]+$/)).toBeVisible();
    });
    await step(page, "다시 결제해 성공", async () => {
      await payOnPage(page, orderId);
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
    });
  });

  test("edge: a paid order's payment page says it cannot be paid again", async ({ page, request }) => {
    const { orderId } = await pendingOrder(page, request);
    await step(page, "다른 탭에서 결제를 마침", async () => {
      const other = await page.context().newPage();
      await payOnPage(other, orderId);
      await other.close();
    });
    await step(page, "결제 페이지를 다시 열면 결제할 수 없다는 안내", async () => {
      await page.goto(`/orders/${orderId}/payment`);
      await expect(page.getByRole("main")).toContainText("결제할 수 없습니다");
      await expect(payButton(page)).toHaveCount(0);
    });
  });

  test("edge: a refund that Toss refuses leaves the order paid and says why", async ({ page, request }) => {
    test.skip(!USES_MOCK, "Toss's test environment cannot be made to refuse a refund; only the mock's fake Toss fails one on request.");
    const { user, orderId } = await pendingOrder(page, request);
    await step(page, "결제한 주문 (환불이 실패하도록 만든 결제)", async () => {
      await payViaApi(request, user, orderId, `refund_fail_${Date.now()}`);
      await page.goto(`/orders/${orderId}`);
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
    });
    await step(page, "주문 취소 → 토스가 환불을 거절", async () => {
      await page.getByRole("button", { name: "주문 취소", exact: true }).click();
      await page.getByRole("dialog", { name: "주문을 취소할까요?" }).getByRole("button", { name: "주문 취소하기" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "환불" }).first()).toBeVisible();
    });
    await step(page, "주문은 결제 완료 그대로", async () => {
      await page.reload();
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
      expect((await getOrderViaApi(request, user, orderId)).status).toBe("PAID");
    });
  });
});

/** Ends the user's session on the backend, as an expiry or a logout elsewhere would; the browser keeps its cookies. */
async function endSession(request: APIRequestContext, user: TestUser) {
  const out = await request.post(`${API_BASE_URL}/api/v1/auth/logout`, {
    headers: { Cookie: `SESSION=${user.session}; XSRF-TOKEN=${user.xsrf}`, "X-XSRF-TOKEN": user.xsrf },
  });
  expect(out.status()).toBe(204);
}

/** Logs in through the dialog opened over the page. */
async function logInOver(page: Page, user: TestUser) {
  const dialog = page.getByRole("dialog", { name: "로그인" });
  await dialog.getByLabel("이메일").fill(user.email);
  await dialog.locator('input[autocomplete="current-password"]').fill(user.password);
  await dialog.getByRole("button", { name: "로그인", exact: true }).click();
}

test.describe("실제 사용에서 놓친 경우", () => {
  test("edge: 장바구니 담기 with a session the backend ended opens the login, which stays open and makes the add", async ({ page, request }) => {
    const user = await createUser(request);
    const product = await findProduct(request, (p) => p.stockQuantity >= 20);
    await signIn(page.context(), user);
    await step(page, "세션이 백엔드에서 끝난 채로 상품 열기", async () => {
      await endSession(request, user);
      await page.goto(`/products/${product.id}`);
    });
    await step(page, "장바구니 담기를 누르면 로그인 창이 열려 있고, 헤더는 로그인으로 바뀜", async () => {
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();
      await expect(page.getByRole("dialog", { name: "로그인" })).toBeVisible();
      expect((await page.context().cookies()).map((c) => c.name)).not.toContain("SESSION");
    });
    await step(page, "로그인하면 담기가 이어짐", async () => {
      await logInOver(page, user);
      await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
    });
  });

  test("edge: a browser that lost its XSRF-TOKEN cookie can still add to the cart and open the payment page", async ({ page, request }) => {
    const { orderId } = await pendingOrder(page, request);
    const product = await findProduct(request, (p) => p.stockQuantity >= 20);
    await step(page, "SESSION만 남고 XSRF-TOKEN 쿠키가 사라짐", async () => {
      await page.context().clearCookies({ name: "XSRF-TOKEN" });
    });
    await step(page, "결제 페이지가 열림", async () => {
      await page.goto(`/orders/${orderId}/payment`);
      await expect(payButton(page)).toBeVisible();
    });
    await step(page, "장바구니 담기도 됨", async () => {
      await page.goto(`/products/${product.id}`);
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
    });
  });

  test("edge: a form sent from a page loaded before a deploy reloads the page instead of showing an error", async ({ page, request }) => {
    const product = await findProduct(request, (p) => p.stockQuantity >= 20);
    const user = await createUser(request);
    await signIn(page.context(), user);
    await page.goto(`/products/${product.id}`);
    await step(page, "배포로 이 페이지가 아는 Server Action이 서버에서 사라짐", async () => {
      await page.route(`**/products/${product.id}`, async (route) => {
        const headers = route.request().headers();
        if (route.request().method() !== "POST" || !headers["next-action"]) return route.continue();
        await route.continue({ headers: { ...headers, "next-action": "00".repeat(21) } });
      });
    });
    await step(page, "장바구니 담기를 누르면 페이지가 다시 열림", async () => {
      const reloaded = page.waitForEvent("load");
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      await reloaded;
      await page.unroute(`**/products/${product.id}`);
    });
    await step(page, "다시 누르면 담김", async () => {
      await page.getByRole("button", { name: "장바구니 담기" }).click();
      await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
    });
  });

  test("edge: the payment page shows the deadline and stops the pay button once it passes", async ({ page, request }) => {
    const { orderId } = await pendingOrder(page, request);
    if (USES_MOCK) await fakeToss(page, { kind: "approve", paymentKey: `tgen_${Date.now()}` });
    await page.clock.install();
    await step(page, "결제 페이지에 결제 기한이 보임", async () => {
      await page.goto(`/orders/${orderId}/payment`);
      await expect(page.getByRole("main").getByText("결제 기한")).toBeVisible();
      await expect(payButton(page)).not.toHaveAttribute("aria-disabled");
    });
    await step(page, "30분이 지나면 결제 버튼이 막히고 이유가 보임", async () => {
      await page.clock.fastForward("31:00");
      await expect(payButton(page)).toHaveAttribute("aria-disabled", "true");
      await expect(page.getByText("결제 기한이 지나 결제할 수 없습니다.", { exact: false })).toBeVisible();
    });
  });

  test("edge: an order cancelled while paying offers to put its products back in the cart", async ({ page, request }) => {
    const { user, orderId } = await pendingOrder(page, request);
    const { lines } = (await getOrderViaApi(request, user, orderId)) as unknown as { lines: { productId: string; quantity: number }[] };
    await step(page, "결제 기한이 지나 주문이 취소된 뒤 결제 실패 페이지", async () => {
      await cancelOrderViaApi(request, user, orderId);
      await page.goto(`/orders/${orderId}/payment/fail?code=ORDER_NOT_PAYABLE&message=${encodeURIComponent("결제할 수 없는 주문입니다.")}`);
    });
    await step(page, "주문 상품 다시 담기를 누르면 장바구니로 가고 상품이 담겨 있음", async () => {
      await page.getByRole("button", { name: "주문 상품 다시 담기" }).click();
      await expect(page).toHaveURL("/cart");
      const cart = await getCartViaApi(request, user);
      expect(cart.items.map((item) => [item.productId, item.quantity])).toEqual(lines.map((line) => [line.productId, line.quantity]));
    });
  });

  test("edge: Toss returning to a browser logged in to another account asks for the paying account, then confirms", async ({ page, request }) => {
    const { user, orderId } = await pendingOrder(page, request);
    const other = await createUser(request);
    const { tossOrderId, amount } = await checkoutViaApi(request, user, orderId);
    const success = `/orders/${orderId}/payment/success?${new URLSearchParams({ paymentKey: `tgen_${Date.now()}`, orderId: tossOrderId, amount: String(amount.amount) })}`;
    await step(page, "다른 계정으로 로그인된 브라우저에 토스가 돌아옴", async () => {
      await signIn(page.context(), other);
      await page.goto(success);
    });
    await step(page, "결제한 계정으로 로그인해 달라는 로그인 페이지", async () => {
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(page.getByText("결제를 마치려면 결제한 계정으로 로그인해 주세요.")).toBeVisible();
    });
    // Toss's test API refuses a paymentKey it never issued, so only the mock's fake Toss can approve this one.
    if (!USES_MOCK) return;
    await step(page, "결제한 계정으로 로그인하면 결제가 승인됨", async () => {
      await page.getByLabel("이메일").fill(user.email);
      await page.locator("#current-password").fill(user.password);
      await page.getByRole("button", { name: "로그인", exact: true }).click();
      await expect(orderStatus(page)).toHaveAttribute("data-status", "PAID");
    });
  });

  test("edge: ordering after the session ended logs in over the form and keeps the address", async ({ page, request }) => {
    const user = await onCheckout(page, request);
    await step(page, "배송지를 입력하는 사이 세션이 끝남", async () => {
      await fillAddress(page);
      await endSession(request, user);
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
    });
    await step(page, "주문서 위에 로그인 창이 열림", async () => {
      await expect(page.getByRole("dialog", { name: "로그인" })).toBeVisible();
      await expect(page).toHaveURL("/checkout");
    });
    await step(page, "로그인하면 창이 닫히고 입력한 배송지가 그대로 있음", async () => {
      await logInOver(page, user);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      for (const [label, value] of Object.entries(ADDRESS)) await expect(field(page, label)).toHaveValue(value);
    });
    await step(page, "다시 누르면 주문됨", async () => {
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
      await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    });
  });

  test("edge: a cart changed in another tab after the order form opened is not ordered unseen", async ({ page, request }) => {
    const user = await onCheckout(page, request);
    const [line] = (await getCartViaApi(request, user)).items;
    await step(page, "주문서를 연 뒤 다른 탭에서 수량을 3개로 바꿈", async () => {
      await fillAddress(page);
      await putInCart(request, user, line!.productId, 3);
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
    });
    await step(page, "바뀌었다는 안내와 함께 주문서가 지금 장바구니를 보여 줌", async () => {
      await expect(formAlert(page)).toContainText("장바구니가 바뀌었습니다");
      await expect(page.getByRole("main")).toContainText("× 3");
      expect(await orderCount(request, user)).toBe(0);
    });
    await step(page, "확인하고 다시 누르면 주문됨", async () => {
      await page.getByRole("button", { name: "주문하고 결제 단계로" }).click();
      await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    });
  });

  test("edge: 더 보기 on the order list after the session ended goes to login", async ({ page, request }) => {
    const user = await createUser(request);
    const product = await findProduct(request, (p) => p.stockQuantity >= 20);
    // One more than a page, each cancelled so the stock comes back.
    for (let i = 0; i < 21; i++) {
      await putInCart(request, user, product.id, 1);
      await cancelOrderViaApi(request, user, await createOrderViaApi(request, user));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page.context(), user);
    await page.goto("/orders");
    await step(page, "세션이 끝난 뒤 더 보기", async () => {
      await endSession(request, user);
      await page.getByRole("button", { name: "더 보기" }).click();
    });
    await step(page, "다시 시도 대신 로그인으로", async () => {
      await expect(page).toHaveURL("/login?next=%2Forders");
      expect((await page.context().cookies()).map((c) => c.name)).not.toContain("SESSION");
    });
  });
});
