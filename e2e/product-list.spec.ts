import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, MOBILE, listedProductIds } from "./support";

/** The cards of the full product list. The home's curated rows hold cards of their own. */
const cards = (page: Page) => page.locator('#all-products ul[role="list"] article');

async function firstPageCount(page: Page) {
  await expect(cards(page).first()).toBeVisible();
  return cards(page).count();
}

async function scrollToBottom(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
}

test.describe("desktop product list", () => {
  test.use(DESKTOP);

  test("desktop: page 2 link changes the URL and the products", async ({ page }) => {
    await page.goto("/");
    await firstPageCount(page);
    const firstPage = await listedProductIds(page);
    await expect(page.getByRole("button", { name: "더 보기" })).toBeHidden();

    const pages = page.getByRole("navigation", { name: "페이지" });
    await pages.getByRole("link", { name: "2 페이지" }).click();

    await expect(page).toHaveURL(/[?&]page=2$/);
    await expect(pages.getByRole("link", { name: "2 페이지" })).toHaveAttribute("aria-current", "page");
    const secondPage = await listedProductIds(page);
    expect(secondPage.length).toBeGreaterThan(0);
    expect(secondPage.filter((id) => firstPage.includes(id))).toEqual([]);
  });

  test("desktop: an unknown category and a page past the end show an empty list", async ({ page }) => {
    await page.goto("/?category=no-such-category");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("없는 카테고리");
    await expect(page.getByText("총 0개")).toBeVisible();
    await expect(page.getByText("조건에 맞는 상품이 없습니다.")).toBeVisible();

    await page.goto("/?page=999");
    await expect(page.getByText("이 페이지에는 상품이 없습니다.")).toBeVisible();
    await page.getByRole("link", { name: "첫 페이지로 가기" }).click();
    await expect(cards(page).first()).toBeVisible();
  });
});

test.describe("mobile product list", () => {
  test.use(MOBILE);

  test("mobile: scrolling loads pages 2 and 3 without duplicate product ids", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "페이지" })).toBeHidden();
    const perPage = await firstPageCount(page);

    for (const loadedPages of [2, 3]) {
      await scrollToBottom(page);
      await expect(cards(page)).toHaveCount(perPage * loadedPages);
    }

    const ids = await listedProductIds(page);
    expect(new Set(ids).size).toBe(ids.length);
    await expect(page).toHaveURL(/\/$/);
  });

  test("mobile: 더 보기 button loads the next page", async ({ page }) => {
    await page.goto("/");
    const perPage = await firstPageCount(page);

    await page.getByRole("button", { name: "더 보기" }).dispatchEvent("click");

    await expect(cards(page)).toHaveCount(perPage * 2);
  });

  test("mobile: end-of-list message appears after the last page", async ({ page }) => {
    await page.goto("/");
    const total = Number((await page.getByText(/^총 [\d,]+개$/).textContent())?.replace(/\D/g, ""));
    const end = page.getByText("마지막 상품입니다.", { exact: false });

    await expect(async () => {
      await scrollToBottom(page);
      await expect(end).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 30_000 });

    await expect(page.getByRole("button", { name: "더 보기" })).toHaveCount(0);
    const ids = await listedProductIds(page);
    expect(ids).toHaveLength(total);
    expect(new Set(ids).size).toBe(total);
  });

  test("mobile: a failed page load shows an alert and 다시 시도 recovers", async ({ page }) => {
    let failNext = true;
    await page.route("**/bff/products**", async (route) => {
      if (!failNext) return route.continue();
      failNext = false;
      return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    });
    await page.goto("/");
    const perPage = await firstPageCount(page);

    await page.getByRole("button", { name: "더 보기" }).dispatchEvent("click");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("더 불러오지 못했습니다");
    await page.getByRole("button", { name: "다시 시도" }).click();

    await expect(cards(page)).toHaveCount(perPage * 2);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("mobile: back from a product detail restores loaded items and scroll position", async ({ page }) => {
    await page.goto("/");
    const perPage = await firstPageCount(page);
    for (const loadedPages of [2, 3]) {
      await scrollToBottom(page);
      await expect(cards(page)).toHaveCount(perPage * loadedPages);
    }
    const target = cards(page).nth(perPage * 2 + 3).getByRole("link");
    await target.scrollIntoViewIfNeeded();
    const href = await target.getAttribute("href");
    const scrollY = await page.evaluate(() => window.scrollY);

    await target.click();
    await expect(page).toHaveURL(href!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goBack();

    await expect(page).toHaveURL(/\/$/);
    await expect(cards(page)).toHaveCount(perPage * 3);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 40);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrollY)).toBeLessThan(40);
    await expect(page.locator(`#all-products a[href="${href}"]`)).toBeInViewport();
  });

  test("mobile: the 홈 crumb on a detail opened from the list returns to where the list was", async ({ page }) => {
    await page.goto("/");
    const perPage = await firstPageCount(page);
    await scrollToBottom(page);
    await expect(cards(page)).toHaveCount(perPage * 2);
    const target = cards(page).nth(perPage + 2).getByRole("link");
    await target.scrollIntoViewIfNeeded();
    const href = await target.getAttribute("href");
    const scrollY = await page.evaluate(() => window.scrollY);

    await target.click();
    await expect(page).toHaveURL(href!);
    await page.getByRole("navigation", { name: "이동 경로" }).getByRole("link", { name: "홈", exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(cards(page)).toHaveCount(perPage * 2);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 40);
    await expect(page.locator(`#all-products a[href="${href}"]`)).toBeInViewport();
  });

  test("mobile: leaving from a shelf after a list visit saves the new spot, not the old one", async ({ page }) => {
    const savedScrollY = () =>
      page.evaluate(() => {
        const key = Object.keys(sessionStorage).find((name) => name.startsWith("feed:"));
        return key ? (JSON.parse(sessionStorage.getItem(key) ?? "null") as { scrollY: number }).scrollY : null;
      });
    await page.goto("/");
    const listCard = cards(page).nth(6).getByRole("link");
    await listCard.scrollIntoViewIfNeeded();
    await listCard.click();
    await expect(page).toHaveURL(/\/products\/\d+$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    const listSpot = await savedScrollY();

    const shelfCard = page.locator('main section:not(#all-products) a[href^="/products/"]').first();
    await shelfCard.scrollIntoViewIfNeeded();
    const shelfSpot = await page.evaluate(() => window.scrollY);
    expect(Math.abs(shelfSpot - (listSpot ?? 0))).toBeGreaterThan(200);
    await shelfCard.click();
    await expect(page).toHaveURL(/\/products\/\d+$/);
    expect(await savedScrollY()).toBe(shelfSpot);

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(shelfSpot + 40);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - shelfSpot)).toBeLessThan(40);
  });

  test("mobile: the 홈 crumb on a detail opened directly opens the list from the top", async ({ page }) => {
    await page.goto("/");
    const href = await cards(page).first().getByRole("link").getAttribute("href");
    await page.goto(href!);
    await page.getByRole("navigation", { name: "이동 경로" }).getByRole("link", { name: "홈", exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(cards(page).first()).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
