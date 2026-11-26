import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, MOBILE } from "./support";

/** The track of one curated row. */
const track = (page: Page, title: string) => page.getByRole("region", { name: title }).locator('ul[role="list"]');
const scrollLeft = (page: Page, title: string) => track(page, title).evaluate((element) => element.scrollLeft);

test.describe("front page", () => {
  test.use(MOBILE);

  test("home: the front page leads with the banner and the curated rows", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("OFFHOUR 겨울 아우터");
    await expect(page.getByRole("link", { name: "아우터 전체 보기" })).toBeVisible();
    await expect(track(page, "지금 할인 중").locator("article").first()).toBeVisible();
    await expect(track(page, "새로 들어온 상품").locator("article").first()).toBeVisible();
    await expect(page.locator("#all-products").getByRole("heading", { level: 2, name: "전체 상품" })).toBeVisible();
  });

  test("home: 지금 할인 중 holds only discounted products", async ({ page }) => {
    await page.goto("/");
    const cards = track(page, "지금 할인 중").locator("article");
    await expect(cards.first()).toBeVisible();

    const texts = await cards.allInnerTexts();

    expect(texts.length).toBeGreaterThan(0);
    expect(texts.filter((text) => /\d+%/.test(text))).toHaveLength(texts.length);
  });

  test("home: the banner opens the category it names", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "아우터 전체 보기" }).click();

    await expect(page).toHaveURL(/\?category=outer$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("아우터");
  });

  test("home: 전체 상품 보기 jumps to the full list", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "전체 상품 보기" }).click();

    await expect(page.locator("#all-products")).toBeInViewport();
  });

  test("home: a filtered list shows the list alone", async ({ page }) => {
    for (const path of ["/?category=top", "/?q=코트", "/?sort=PRICE_ASC", "/?page=2"]) {
      await page.goto(path);

      await expect(page.getByRole("region", { name: "지금 할인 중" })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "새로 들어온 상품" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "아우터 전체 보기" })).toHaveCount(0);
      await expect(page.locator("#all-products").getByRole("heading", { level: 1 })).toBeVisible();
    }
  });

  test("home: moving focus along a curated row scrolls it sideways", async ({ page }) => {
    await page.goto("/");
    const row = track(page, "새로 들어온 상품");
    const names = row.locator("article h2 a");
    await expect(names.first()).toBeVisible();

    await names.nth((await names.count()) - 1).focus();

    await expect.poll(() => scrollLeft(page, "새로 들어온 상품")).toBeGreaterThan(0);
    await expect(row.locator("li").last()).toBeInViewport();
  });
});

test.describe("front page on a desktop", () => {
  test.use(DESKTOP);

  test("home: the row's next and previous buttons scroll it and disable at the ends", async ({ page }) => {
    await page.goto("/");
    const row = page.getByRole("region", { name: "새로 들어온 상품" });
    const previous = row.getByRole("button", { name: "새로 들어온 상품 이전 상품" });
    const next = row.getByRole("button", { name: "새로 들어온 상품 다음 상품" });

    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    await next.click();

    await expect.poll(() => scrollLeft(page, "새로 들어온 상품")).toBeGreaterThan(0);
    await expect(previous).toBeEnabled();

    await previous.click();

    await expect.poll(() => scrollLeft(page, "새로 들어온 상품")).toBe(0);
    await expect(previous).toBeDisabled();
  });
});
