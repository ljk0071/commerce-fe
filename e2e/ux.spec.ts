import { expect, test, type Page } from "@playwright/test";
import { MOBILE } from "./support";

test.use(MOBILE);

const header = (page: Page) => page.getByRole("banner");
const headerBottom = (page: Page) => header(page).evaluate((element) => element.getBoundingClientRect().bottom);

/** Scrolls by a wheel where there is one; mobile Safari has none, so there the page is scrolled from inside. */
async function scrollPage(page: Page, by: number, browserName: string) {
  if (browserName === "webkit") await page.evaluate((by) => window.scrollBy(0, by), by);
  else await page.mouse.wheel(0, by);
}

/**
 * Scrolls down until the header is out of view. Without scroll-state queries (WebKit) the script hides it, and
 * it listens from hydration on, which a slow machine can finish after the first scroll.
 */
async function scrollUntilHeaderHides(page: Page, browserName: string) {
  await expect(async () => {
    await scrollPage(page, 600, browserName);
    expect(await headerBottom(page)).toBeLessThanOrEqual(0);
  }).toPass();
}

test("ux: the site header hides while scrolling down and returns on scrolling up", async ({ page, browserName }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // It slides away rather than jumping, unless the reader has asked for less motion. The end event carries the
  // slide's length. Reading the running animation as it starts would miss it on a slow machine, where the start
  // event can arrive after the slide is over.
  await header(page).evaluate((element) => {
    element.addEventListener("transitionend", (event) => {
      // The event bubbles: a link or button inside ending its own transition must not overwrite the slide.
      if (event.target !== element || (event as TransitionEvent).propertyName !== "translate") return;
      element.dataset.slide = String(Math.round((event as TransitionEvent).elapsedTime * 1000));
    });
  });
  await scrollUntilHeaderHides(page, browserName);
  await expect.poll(() => header(page).evaluate((element) => Number(element.dataset.slide ?? 0))).toBeGreaterThanOrEqual(300);

  await scrollPage(page, -100, browserName);
  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});

test("ux: without scroll-state queries, as in Safari, the header still hides on the way down", async ({ page, browserName }) => {
  // The browser under test has the query, so it is taken away the way Safari lacks it.
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((...args: [string, string?]) =>
      args[0] === "container-type" && args[1] === "scroll-state" ? false : supports(...(args as [string, string]))) as typeof CSS.supports;
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const hiddenByScript = () => header(page).evaluate((element) => /hidden/.test(element.className));

  // The script listens from hydration on, which a slow machine can finish after the first scroll: scroll again until it hides.
  await expect(async () => {
    await scrollPage(page, 600, browserName);
    expect(await hiddenByScript()).toBe(true);
  }).toPass();
  await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

  await scrollPage(page, -100, browserName);
  await expect.poll(hiddenByScript).toBe(false);
  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});

test("ux: phones do not turn emails, numbers or addresses into links, which would break hydration", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator('meta[name="format-detection"]')).toHaveAttribute("content", /email=no/);
  await expect(page.locator('meta[name="format-detection"]')).toHaveAttribute("content", /telephone=no/);
  await expect(page.locator('meta[name="format-detection"]')).toHaveAttribute("content", /address=no/);
});

test("ux: the site header stays in view while it holds keyboard focus", async ({ page, browserName }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await scrollUntilHeaderHides(page, browserName);

  await header(page).getByRole("link", { name: "장바구니" }).focus();

  await expect.poll(() => headerBottom(page)).toBeGreaterThan(0);
});
