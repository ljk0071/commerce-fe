import { expect, test, type Page } from "@playwright/test";
import { API_BASE_URL, APP_URL, USES_MOCK } from "./env";

const PROVIDERS = [
  { id: "google", link: "Google로 로그인", formPost: false },
  { id: "apple", link: "Apple로 로그인", formPost: true },
  { id: "naver", link: "네이버 로그인", formPost: false },
] as const;

const signedIn = (page: Page) => expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();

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
    await page.goto("/login?next=%2Fcart");
    await page.getByRole("link", { name: "Apple로 로그인" }).click();
    const formPost = page.waitForRequest((request) => request.url() === `${APP_URL}/login/oauth2/code/apple`);

    await page.getByRole("button", { name: "허용" }).click();

    const request = await formPost;
    expect(request.method()).toBe("POST");
    expect(new URLSearchParams(request.postData() ?? "").get("code")).toBe("allow");
    await expect(page).toHaveURL("/cart");
    await signedIn(page);
  });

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
    const callback = page.waitForRequest((request) => request.url().startsWith(`${APP_URL}/auth/oauth/callback?code=`));
    await page.getByRole("button", { name: "허용" }).click();
    const usedUrl = (await callback).url();
    await signedIn(page);

    const other = await browser.newPage();
    await other.goto(usedUrl);

    await expect(other).toHaveURL("/login?error=OAUTH_FAILED");
    await expect(other.getByRole("main").getByRole("alert")).toHaveText("소셜 로그인에 실패했습니다. 잠시 뒤 다시 시도해 주세요.");
    await other.close();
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
  const response = await request.get("/oauth2/authorization/google", { headers: { "X-Forwarded-Proto": "https" }, maxRedirects: 0 });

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
  const response = await request.post(`${API_BASE_URL}/api/v1/auth/oauth/token`, { data: { code: "not-a-real-code" } });

  expect(response.status()).toBe(400);
  expect(((await response.json()) as { code: string }).code).toBe("OAUTH_CODE_INVALID");
});

test("oauth: an unknown provider answers 404", async ({ request }) => {
  const response = await request.get("/auth/oauth/kakao?next=%2Fcart", { maxRedirects: 0 });

  expect(response.status()).toBe(404);
});
