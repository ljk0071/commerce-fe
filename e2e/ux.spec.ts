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

test("ux: the site header stays in view while it holds keyboard focus", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

  await header(page).getByRole("link", { name: "장바구니" }).focus();

  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});
