import { expect, test, type Page } from "@playwright/test";

/**
 * Requests for the 아우터 list's page data: the full fetch that the dwell starts, or a navigation. The shell prefetch
 * of a link in view carries Next-Router-Prefetch and is left out; it can land after networkidle.
 */
function watchOuter(page: Page) {
  const asked: string[] = [];
  page.on("request", (request) => {
    const headers = request.headers();
    if (request.url().includes("category=outer") && headers["rsc"] === "1" && !headers["next-router-prefetch"]) asked.push(request.url());
  });
  return asked;
}

/**
 * The shop's pages are dynamic, so a link in view prefetches at most its loading shell. Resting the pointer on
 * a menu link for a moment asks for the whole page, data included, so the click lands on a page already there.
 */
test("prefetch: resting the pointer on a category fetches that whole list before the click", async ({ page }) => {
  const asked = watchOuter(page);
  await page.goto("/");
  const link = page.getByRole("navigation", { name: "카테고리" }).getByRole("link", { name: "아우터" });
  await expect(link).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = asked.length;

  await link.hover();

  await expect.poll(() => asked.length).toBeGreaterThan(before);
});

test("prefetch: a pointer passing over a category fetches nothing", async ({ page }) => {
  await page.clock.install();
  const asked = watchOuter(page);
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "카테고리" });
  await expect(menu).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = asked.length;
  // The page's timers stop while the pointer passes: on a slow runner the two hovers alone took longer than the
  // dwell, so real time decided the result. Moving away must clear the timer, so running it afterwards fetches nothing.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);

  await menu.getByRole("link", { name: "아우터" }).hover();
  await menu.getByRole("link", { name: "상의" }).hover();
  await page.mouse.move(0, 400);
  await page.clock.runFor(800);
  await page.waitForTimeout(300);

  expect(asked.length).toBe(before);
});

/**
 * Cloudflare counts each visitor IP's requests for these pages and blocks them for a moment when there are many
 * (200 in 10 seconds). People in one office share an IP, so the links every page carries must not add to the count.
 */
test("prefetch: login links in view fetch nothing, and resting the pointer on one fetches the login page", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/(login|signup|password-reset)$/.test(pathname) && request.headers()["rsc"] === "1") asked.push(request.url());
  });
  for (const path of ["/", "/login", "/signup", "/password-reset"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(asked).toEqual([]);

  const login = page.getByRole("navigation", { name: "주 메뉴" }).getByRole("link", { name: "로그인" });
  await login.hover();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await login.click();
  await expect(page.getByRole("heading", { name: "로그인" }).first()).toBeVisible();
});
