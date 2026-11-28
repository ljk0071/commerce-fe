import { expect, test } from "@playwright/test";

/**
 * The shop's pages are dynamic, so a link in view prefetches at most its loading shell. Pointing at a menu
 * link asks for the whole page, data included, so the click lands on a page that is already there.
 */
test("prefetch: pointing at a category fetches that whole list before the click", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("category=outer") && request.headers()["rsc"] === "1") asked.push(request.url());
  });
  await page.goto("/");
  const link = page.getByRole("navigation", { name: "카테고리" }).getByRole("link", { name: "아우터" });
  await expect(link).toBeVisible();
  await page.waitForLoadState("networkidle");
  const beforeHover = asked.length;

  await link.hover();

  await expect.poll(() => asked.length).toBeGreaterThan(beforeHover);
});
