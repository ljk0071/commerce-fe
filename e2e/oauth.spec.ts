import { expect, test, type Page } from "@playwright/test";
import { API_BASE_URL, APP_URL, USES_MOCK } from "./env";
import { findProduct, hydrated, xsrfToken } from "./support";

const PROVIDERS = [
  { id: "google", link: "Google로 로그인" },
  { id: "naver", link: "네이버 로그인" },
] as const;

const signedIn = (page: Page) => expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
const failedAlert = (page: Page) =>
  expect(page.getByRole("main").getByRole("alert")).toHaveText("소셜 로그인에 실패했습니다. 잠시 뒤 다시 시도해 주세요.");
// A well-formed binding for the requests that skip /auth/oauth/{provider}.
const BINDING = "e2e-binding-".padEnd(43, "x");

test.describe("through the mock consent page", () => {
  test.skip(!USES_MOCK, "A real backend sends the browser to the real provider.");

  for (const provider of PROVIDERS) {
    test(`oauth: ${provider.id} signs in through the consent page and returns to next`, async ({ page }) => {
      await page.goto("/login?next=%2Forders");
      await page.getByRole("link", { name: provider.link }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("목 서버");

      await page.getByRole("button", { name: "허용" }).click();

      await expect(page).toHaveURL("/orders");
      await signedIn(page);
    });
  }

  test("oauth: apple returns with a form POST that the proxy passes to the backend", async ({ page }) => {
    // The Apple button is hidden (OAUTH_PROVIDERS), so this starts where it would link to.
    await page.goto("/auth/oauth/apple?next=%2Fcart");
    const formPost = page.waitForRequest((request) => request.url() === `${APP_URL}/login/oauth2/code/apple`);

    await page.getByRole("button", { name: "허용" }).click();

    const request = await formPost;
    expect(request.method()).toBe("POST");
    expect(new URLSearchParams(request.postData() ?? "").get("code")).toBe("allow");
    await expect(page).toHaveURL("/cart");
    await signedIn(page);
  });

  test("oauth: a cart add pressed while logged out is made after a social login, back on the product with the toast", async ({ page, request }) => {
    // Not simply the first one: that is a limited edition other tests buy up.
    const item = await findProduct(request, (product) => product.stockQuantity >= 20);
    await page.goto(`/products/${item.id}`);
    await page.getByRole("button", { name: "장바구니 담기" }).click();
    await page.getByRole("dialog", { name: "로그인" }).getByRole("link", { name: "Google로 로그인" }).click();

    await page.getByRole("button", { name: "허용" }).click();

    await expect(page).toHaveURL(`/products/${item.id}`);
    await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
    await signedIn(page);
  });

  for (const session of ["logged out", "with a session the backend ended"]) {
    test(`oauth: ${session}, a social login pressed the moment the dialog opens leaves for the provider`, async ({ page, request }) => {
      const path = `/products/${(await findProduct(request, (item) => item.stockQuantity >= 20)).id}`;
      if (session !== "logged out") {
        await page.context().addCookies([{ name: "SESSION", value: "ended", url: APP_URL, httpOnly: true, sameSite: "Lax" }]);
      }
      await page.goto(path);
      const add = page.getByRole("button", { name: "장바구니 담기" });
      await hydrated(add);
      // Slow page data, so a refresh still under way when the dialog opens is cancelled by the click.
      await page.route(`**${path}?*`, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        await route.continue();
      });

      await add.click();
      await page.getByRole("dialog", { name: "로그인" }).getByRole("link", { name: "Google로 로그인" }).click();

      await expect(page.getByRole("heading", { level: 1 })).toContainText("목 서버");
    });
  }

  test("oauth: the signup page starts the same flow and returns to next", async ({ page }) => {
    await page.goto("/signup?next=%2Fcart");
    await page.getByRole("link", { name: "네이버로 시작하기" }).click();

    await page.getByRole("button", { name: "허용" }).click();

    await expect(page).toHaveURL("/cart");
    await signedIn(page);
  });

  test("oauth: cancelling on the consent page says the login was cancelled", async ({ page }) => {
    await page.goto("/login?next=%2Fcart");
    await page.getByRole("link", { name: "Google로 로그인" }).click();

    await page.getByRole("button", { name: "취소" }).click();

    await expect(page).toHaveURL("/login?error=OAUTH_CANCELLED&next=%2Fcart");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("로그인을 취소했습니다.");
    await expect(page.getByRole("button", { name: "로그아웃" })).toHaveCount(0);
  });

  test("oauth: an email registered with a password shows EMAIL_TAKEN", async ({ page }) => {
    await page.goto("/signup");
    await page.getByRole("link", { name: "네이버로 시작하기" }).click();

    await page.getByRole("button", { name: "이미 가입된 이메일로" }).click();

    await expect(page).toHaveURL("/login?error=EMAIL_TAKEN");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "이 이메일은 다른 방법으로 가입되어 있습니다. 가입한 방법으로 로그인해 주세요.",
    );
  });

  test("oauth: a reused one-time code fails with OAUTH_FAILED", async ({ page, browser }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Google로 로그인" }).click();
    await expect(page.getByRole("button", { name: "허용" })).toBeVisible();
    const binding = (await page.context().cookies()).find((cookie) => cookie.name === "oauth_binding");
    expect(binding).toBeDefined();
    const callback = page.waitForRequest((request) => request.url().startsWith(`${APP_URL}/auth/oauth/callback?code=`));
    await page.getByRole("button", { name: "허용" }).click();
    const usedUrl = (await callback).url();
    await signedIn(page);

    // Same binding as the first use, so only the reuse can make the exchange fail.
    const other = await browser.newContext();
    await other.addCookies([binding!]);
    const otherPage = await other.newPage();
    await otherPage.goto(usedUrl);

    await expect(otherPage).toHaveURL("/login?error=OAUTH_FAILED");
    await failedAlert(otherPage);
    await other.close();
  });

  test("oauth: back onto the spent callback after a social login stays logged in instead of failing", async ({ page }) => {
    await page.goto("/login?next=%2Fcart");
    await page.getByRole("link", { name: "Google로 로그인" }).click();
    const callback = page.waitForRequest((request) => request.url().startsWith(`${APP_URL}/auth/oauth/callback?code=`));
    await page.getByRole("button", { name: "허용" }).click();
    const usedUrl = (await callback).url();
    await expect(page).toHaveURL("/cart");

    await page.goto(usedUrl);

    await expect(page).toHaveURL("/");
    await signedIn(page);
  });

  test("oauth: a code started in another browser is rejected (login CSRF)", async ({ browser }) => {
    const attacker = await browser.newContext();
    const attackerPage = await attacker.newPage();
    let planted: (url: string) => void = () => {};
    const plantedUrl = new Promise<string>((resolve) => (planted = resolve));
    // The attacker consents with their own account and keeps the callback URL instead of opening it.
    await attackerPage.route("**/login/oauth2/code/google?**", async (route) => {
      const response = await route.fetch({ maxRedirects: 0 });
      planted(new URL(response.headers().location ?? "", APP_URL).href);
      await route.abort();
    });
    await attackerPage.goto("/login");
    await attackerPage.getByRole("link", { name: "Google로 로그인" }).click();
    await attackerPage.getByRole("button", { name: "허용" }).click();
    const url = await plantedUrl;
    expect(url).toMatch(/\/auth\/oauth\/callback\?code=/);

    const victim = await browser.newContext();
    const victimPage = await victim.newPage();
    await victimPage.goto(url);

    await expect(victimPage).toHaveURL("/login?error=OAUTH_FAILED");
    await failedAlert(victimPage);
    expect((await victim.cookies()).map((cookie) => cookie.name)).not.toContain("SESSION");
    await attacker.close();
    await victim.close();
  });

  test("oauth: a next that leaves the site falls back to /", async ({ page }) => {
    await page.goto("/login?next=%2F%2Fevil.example%2F");
    await page.getByRole("link", { name: "Google로 로그인" }).click();

    await page.getByRole("button", { name: "허용" }).click();

    await expect(page).toHaveURL("/");
    await signedIn(page);
  });
});

// These also run against a real backend (API_BASE_URL) and check what Spring must do for the flow to work.
test("oauth: the proxy sends the frontend origin to the backend for redirect_uri and passes Set-Cookie", async ({ request }) => {
  const response = await request.get(`/oauth2/authorization/google?binding=${BINDING}`, {
    headers: { "X-Forwarded-Proto": "https" },
    maxRedirects: 0,
  });

  const expected = `https://${new URL(APP_URL).host}/login/oauth2/code/google`;
  const redirectUri =
    response.status() === 302
      ? new URL(response.headers().location ?? "").searchParams.get("redirect_uri")
      : (/<form method="get" action="([^"]+)"/.exec(await response.text())?.[1] ?? null);
  expect(redirectUri).toBe(expected);
  expect(response.headers()["set-cookie"]).toBeTruthy();
});

test("oauth: the proxy passes a form POST callback and returns the backend's redirect to /auth/oauth/callback unfollowed", async ({ request }) => {
  const response = await request.post("/login/oauth2/code/apple", { form: { code: "not-a-real-code", state: "not-a-real-state" }, maxRedirects: 0 });

  // Relative, or absolute on the frontend origin: Spring's ForwardedHeaderFilter turns relative redirects into absolute ones.
  const location = new URL(response.headers().location ?? "", APP_URL);
  expect(response.status()).toBe(302);
  expect(location.href).toBe(`${APP_URL}/auth/oauth/callback?error=OAUTH_FAILED`);
});

test("oauth: the token exchange refuses an unknown code with 400 OAUTH_CODE_INVALID", async ({ request }) => {
  const xsrf = await xsrfToken(request);
  const response = await request.post(`${API_BASE_URL}/api/v1/auth/oauth/token`, {
    headers: { "X-XSRF-TOKEN": xsrf },
    data: { code: "not-a-real-code", binding: BINDING },
  });

  expect(response.status()).toBe(400);
  expect(((await response.json()) as { code: string }).code).toBe("OAUTH_CODE_INVALID");
});

test("oauth: an unknown provider answers 404", async ({ request }) => {
  const response = await request.get("/auth/oauth/kakao?next=%2Fcart", { maxRedirects: 0 });

  expect(response.status()).toBe(404);
});
