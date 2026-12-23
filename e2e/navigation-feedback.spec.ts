import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, hydrated, MOBILE } from "./support";

/**
 * Holds every request for page data (the RSC payloads, prefetches included) until the returned function is called,
 * so the moment between a click and the next page can be looked at however slow the machine is.
 */
async function holdPages(page: Page): Promise<() => void> {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/*", async (route) => {
    if (route.request().headers()["rsc"] === "1") await released;
    await route.continue();
  });
  return release;
}

const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) => elements.map((element) => {
    const box = element.getBoundingClientRect();
    return [Math.round(box.x), Math.round(box.width)];
  }));

test.describe("desktop", () => {
  test.use(DESKTOP);

  test("nav: a category shows as chosen the moment it is pressed, nothing in the menu moves, and the list dims", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "카테고리" });
    const outer = menu.getByRole("link", { name: "아우터" });
    const all = menu.getByRole("link", { name: "전체" });
    await expect(all).toHaveAttribute("aria-current", "page");
    const before = await boxes(page, 'nav[aria-label="카테고리"] a');
    const brand = await all.evaluate((element) => getComputedStyle(element).color);
    const release = await holdPages(page);
    await hydrated(outer);

    await outer.click();

    await expect.poll(() => outer.evaluate((element) => getComputedStyle(element).color)).toBe(brand);
    expect(await all.evaluate((element) => getComputedStyle(element).color)).not.toBe(brand);
    expect(await boxes(page, 'nav[aria-label="카테고리"] a')).toEqual(before);
    await expect.poll(() => page.locator("main").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(1);

    release();
    await expect(page).toHaveURL(/category=outer/);
    await expect(outer).toHaveAttribute("aria-current", "page");
    await expect.poll(() => page.locator("main").evaluate((element) => Number(getComputedStyle(element).opacity))).toBe(1);
  });

  test("nav: a sort shows as chosen the moment it is pressed without the sort row changing width", async ({ page }) => {
    await page.goto("/?category=outer");
    const sorts = page.getByRole("navigation", { name: "정렬" });
    const low = sorts.getByRole("link", { name: "낮은 가격순" });
    const before = await boxes(page, 'nav[aria-label="정렬"] a');
    const brand = await sorts.locator('[aria-current="page"]').evaluate((element) => getComputedStyle(element).color);
    const release = await holdPages(page);
    await hydrated(low);

    await low.click();

    await expect.poll(() => low.evaluate((element) => getComputedStyle(element).color)).toBe(brand);
    expect(await boxes(page, 'nav[aria-label="정렬"] a')).toEqual(before);
    release();
    await expect(page).toHaveURL(/sort=PRICE_ASC/);
  });

  test("nav: a slow move to another page keeps the page being left, dimmed, with no skeleton in its place", async ({ page }) => {
    await page.goto("/");
    await page.locator('#all-products ul[role="list"] article h2 a').first().click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
    const release = await holdPages(page);

    await page.getByRole("banner").getByRole("link", { name: "첫마디 홈" }).click();

    // Safari's back gesture shows the page as last painted when it was left, so that must still be the product.
    await expect(page.locator("html")).toHaveAttribute("data-navigating", "");
    await expect(page.locator("main").getByRole("status")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    release();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("#all-products")).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use(MOBILE);

  test("nav: the category row does not move when a category is pressed", async ({ page }) => {
    await page.goto("/");
    const before = await boxes(page, 'nav[aria-label="카테고리"] a');
    const release = await holdPages(page);

    const tops = page.getByRole("navigation", { name: "카테고리" }).getByRole("link", { name: "상의" });
    // The page dims only once React has taken over the link.
    await hydrated(tops);
    await tops.click();

    await expect.poll(() => page.locator("main").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(1);
    expect(await boxes(page, 'nav[aria-label="카테고리"] a')).toEqual(before);
    release();
  });
});
