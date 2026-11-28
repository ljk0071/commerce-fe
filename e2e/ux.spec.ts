import { expect, test, type Page } from "@playwright/test";
import { MOBILE } from "./support";

test.use(MOBILE);

const header = (page: Page) => page.getByRole("banner");
const headerBottom = (page: Page) => header(page).evaluate((element) => element.getBoundingClientRect().bottom);

test("ux: the site header hides while scrolling down and returns on scrolling up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.mouse.wheel(0, 600);
  await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

  await page.mouse.wheel(0, -100);
  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});

test("ux: without scroll-state queries, as in Safari, the header still hides on the way down", async ({ page }) => {
  // The browser under test has the query, so it is taken away the way Safari lacks it.
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((...args: [string, string?]) =>
      args[0] === "container-type" && args[1] === "scroll-state" ? false : supports(...(args as [string, string]))) as typeof CSS.supports;
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const hiddenByScript = () => header(page).evaluate((element) => /hidden/.test(element.className));

  await page.mouse.wheel(0, 600);
  await expect.poll(hiddenByScript).toBe(true);
  await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

  await page.mouse.wheel(0, -100);
  await expect.poll(hiddenByScript).toBe(false);
  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});

test("ux: the site header stays in view while it holds keyboard focus", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

  await header(page).getByRole("link", { name: "장바구니" }).focus();

  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});
