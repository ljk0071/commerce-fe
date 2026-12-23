import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, hydrated, MOBILE, listedProductIds } from "./support";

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

  test("desktop: 처음, 끝 and the page field move between pages and keep the sort", async ({ page }) => {
    await page.goto("/?sort=PRICE_ASC&page=2");
    const pages = page.getByRole("navigation", { name: "페이지" });
    const field = pages.getByRole("textbox", { name: "페이지" });
    const last = pages.getByRole("link", { name: "끝 페이지" });
    const totalPages = Number(new URL((await last.getAttribute("href"))!, "http://shop.invalid").searchParams.get("page"));
    expect(totalPages).toBeGreaterThanOrEqual(3);
    await expect(field).toHaveAccessibleDescription(`전체 ${totalPages}페이지`);

    await expect(pages.getByRole("link", { name: "처음 페이지" })).toHaveAttribute("href", "/?sort=PRICE_ASC");
    await last.click();
    await expect(page).toHaveURL(new RegExp(`sort=PRICE_ASC&page=${totalPages}$`));
    await expect(pages.getByRole("link", { name: `${totalPages} 페이지` })).toHaveAttribute("aria-current", "page");
    await expect(last).toHaveCount(0);

    await field.fill("3");
    await pages.getByRole("button", { name: "이동" }).click();
    await expect(page).toHaveURL(/sort=PRICE_ASC&page=3$/);
    await expect(pages.getByRole("link", { name: "3 페이지" })).toHaveAttribute("aria-current", "page");

    // A number past the last page stays here and says why.
    await field.fill(String(totalPages + 5));
    await pages.getByRole("button", { name: "이동" }).click();
    await expect.poll(() => field.evaluate((input: HTMLInputElement) => input.validationMessage)).toBe(`1에서 ${totalPages} 사이의 페이지 번호를 넣어 주세요.`);
    await expect(page).toHaveURL(/sort=PRICE_ASC&page=3$/);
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

for (const [name, device] of [["desktop", DESKTOP], ["mobile", MOBILE]] as const) {
  test.describe(`${name} back after a slow move`, () => {
    test.use(device);

    test(`${name}: back after a slow move to a detail returns to the spot left`, async ({ page }) => {
      // As on next dev or a slow connection: no product page waits in the prefetch cache, and the move itself
      // takes long enough that the list is left dimmed for a while.
      const { promise: released, resolve: release } = Promise.withResolvers<void>();
      await page.route(/\/products\/[0-9a-f-]{36}/, async (route) => {
        if (route.request().headers()["next-router-prefetch"]) return route.abort();
        await released;
        return route.continue();
      });
      await page.goto("/");
      await page.evaluate(() => window.scrollTo(0, 1800));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1500);
      const scrollY = await page.evaluate(() => window.scrollY);
      const card = page.locator('#all-products a[href^="/products/"]').filter({ visible: true });
      let target = card.first();
      for (const link of await card.all()) {
        const box = await link.boundingBox();
        if (box && box.y > 150 && box.y < 600) {
          target = link;
          break;
        }
      }
      await hydrated(target);
      await target.click();
      // The list stays, dimmed, while the product page is on its way.
      await expect(page.locator("html")).toHaveAttribute("data-navigating", "");
      release();
      await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.unroute(/\/products\/[0-9a-f-]{36}/);

      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 40);
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrollY)).toBeLessThan(40);
    });

    test(`${name}: back puts the header as it was when the list was left, from the first frame`, async ({ page }) => {
      await page.goto("/");
      const listLinks = page.locator('#all-products ul[role="list"] article h2 a');
      await hydrated(listLinks.first());
      // Down the list the way a reader goes there, so the header slides away as it does for them. Chrome hides it
      // on a real scroll (scroll-state query); Safari's script hides it on any scroll, and mobile WebKit has no wheel.
      if (name === "desktop" && test.info().project.name !== "webkit") {
        await page.mouse.move(640, 400);
        for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300);
      } else {
        for (let y = 300; y <= 1800; y += 300) await page.evaluate((top) => window.scrollTo(0, top), y);
      }
      const headerHidden = () => page.evaluate(() => (document.querySelector("header")?.getBoundingClientRect().bottom ?? 1) <= 0);
      // Safari's script starts listening in an effect, which a slow machine runs well after React has marked the links
      // hydrated: all the scrolling above can be over by then. So scroll on until the header answers.
      if (!(await page.evaluate(() => CSS.supports("container-type", "scroll-state")))) {
        await expect
          .poll(async () => {
            await page.evaluate(() => window.scrollBy(0, 10));
            return headerHidden();
          })
          .toBe(true);
      }
      await page.waitForTimeout(600);
      const hiddenWhenLeft = await headerHidden();
      let target = listLinks.first();
      for (const link of await listLinks.all()) {
        const box = await link.boundingBox();
        if (box && box.y > 150 && box.y < 600) {
          target = link;
          break;
        }
      }
      await target.click();
      await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(() => {
        const frames: boolean[] = [];
        (window as unknown as { headerFrames: boolean[] }).headerFrames = frames;
        addEventListener("popstate", () => {
          const tick = () => {
            if (document.querySelector("#all-products")) frames.push((document.querySelector("header")?.getBoundingClientRect().bottom ?? 1) <= 0);
            if (frames.length < 20) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      });

      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect.poll(() => page.evaluate(() => (window as unknown as { headerFrames: boolean[] }).headerFrames.length)).toBe(20);
      // No frame where it shows its edge and slides away, or hides and comes back.
      const frames = await page.evaluate(() => (window as unknown as { headerFrames: boolean[] }).headerFrames);
      expect(frames.every((hidden) => hidden === hiddenWhenLeft)).toBe(true);
    });

    test(`${name}: going to a detail and back again and again leaves the list where it was`, async ({ page }) => {
      await page.goto("/");
      const listLinks = page.locator('#all-products ul[role="list"] article h2 a');
      await expect(listLinks.first()).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 1800));
      await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(1800);
      for (let trip = 0; trip < 3; trip++) {
        let target = listLinks.first();
        for (const link of await listLinks.all()) {
          const box = await link.boundingBox();
          if (box && box.y > 150 && box.y < 600) {
            target = link;
            break;
          }
        }
        await target.click();
        await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(/\/$/);
        // Nothing above the list may grow after the position is put back (the shelf buttons once did, by 23px).
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(1800);
      }
    });

    test(`${name}: photos redrawn by back decode with the first frame, so they do not blink`, async ({ page }) => {
      const decodings = () =>
        page.evaluate(() => [...new Set([...document.querySelectorAll("main img")].map((img) => img.getAttribute("decoding")))]);
      await page.goto("/");
      // A first visit decodes off the main thread, so scrolling never waits on a photo.
      expect(await decodings()).toEqual(["async"]);
      const product = page.locator('#all-products a[href^="/products/"]').first();
      await hydrated(product);
      // The app brings back at once only a photo that was shown, so leave after the ones on screen have loaded.
      await product.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          page.evaluate(() =>
            [...document.querySelectorAll<HTMLImageElement>("main img")]
              .filter((img) => {
                const box = img.getBoundingClientRect();
                return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
              })
              .every((img) => img.complete && img.naturalWidth > 0),
          ),
        )
        .toBe(true);
      await product.click();
      await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.locator("#all-products img").first()).toBeVisible();
      expect(await decodings()).toEqual(["sync"]);
      // A photo shown before comes back as the file it showed, with no srcset to pick again, so it is complete
      // at once (Safari painted the grey ground for a frame while it re-picked a srcset candidate).
      const onScreen = await page.evaluate(() =>
        [...document.querySelectorAll("main img")]
          .filter((img) => {
            const box = img.getBoundingClientRect();
            return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
          })
          .map((img) => ({ srcset: img.getAttribute("srcset"), complete: (img as HTMLImageElement).complete })),
      );
      expect(onScreen.length).toBeGreaterThan(0);
      expect(onScreen.every((img) => !img.srcset && img.complete)).toBe(true);
    });
  });
}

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
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    const listSpot = await savedScrollY();

    const shelfCard = page.locator('main section:not(#all-products) a[href^="/products/"]').first();
    await shelfCard.scrollIntoViewIfNeeded();
    const shelfSpot = await page.evaluate(() => window.scrollY);
    expect(Math.abs(shelfSpot - (listSpot ?? 0))).toBeGreaterThan(200);
    await shelfCard.click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);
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
