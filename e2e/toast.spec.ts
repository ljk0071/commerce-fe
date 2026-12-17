import { expect, test, type Page } from "@playwright/test";
import { createUser, DESKTOP, findProduct, MOBILE, signIn } from "./support";

/** Longer than any success toast's reading time, so a toast that is still open after it is paused. */
const WELL_PAST_ANY_TOAST = 60_000;

const toast = (page: Page) => page.getByRole("region", { name: "알림" }).locator("[popover]");

async function openProduct(page: Page) {
  const user = await createUser(page.request);
  await signIn(page.context(), user);
  const product = await findProduct(page.request, (item) => item.stockQuantity >= 20 && item.maxPerOrder >= 2);
  await page.clock.install();
  await page.goto(`/products/${product.id}`);
  await page.getByLabel("수량").selectOption("2");
}

for (const [device, use] of [
  ["desktop", DESKTOP],
  ["mobile", MOBILE],
] as const) {
  test.describe(device, () => {
    test.use(use);

    test(`toast: the add-to-cart toast closes on its own and the inline cart status stays on ${device}`, async ({ page }) => {
      await openProduct(page);
      const add = page.getByRole("button", { name: "장바구니 담기" });
      await add.focus();
      await page.keyboard.press("Enter");

      await expect(toast(page)).toContainText("장바구니에 2개를 담았습니다.");
      await expect(add).toBeFocused();
      const addBox = await add.evaluate((button) => {
        const { top, bottom } = button.getBoundingClientRect();
        return { top, bottom };
      });
      const toastBox = await toast(page).evaluate(async (element) => {
        await Promise.all(element.getAnimations().map((animation) => animation.finished));
        const { top, bottom } = element.getBoundingClientRect();
        return { top, bottom };
      });
      // The toast never covers the control that opened it (WCAG 2.4.11). On a phone the buying bar is pinned to the
      // bottom edge and the toast sits above it; on a desktop the button is in the flow and the toast sits below it.
      const clear = addBox.bottom <= toastBox.top || toastBox.bottom <= addBox.top;
      expect(clear, `add ${JSON.stringify(addBox)} overlaps toast ${JSON.stringify(toastBox)}`).toBe(true);
      const status = page.getByRole("main").getByText("장바구니에 2개 담겨 있습니다.");
      await expect(status).toBeVisible();

      await page.clock.fastForward(WELL_PAST_ANY_TOAST);

      await expect(toast(page)).toHaveCount(0);
      await expect(status).toBeVisible();
      await expect(add).toBeFocused();
      await expect(page.getByLabel("수량")).toHaveValue("2");
      await page.getByRole("main").getByRole("link", { name: "장바구니 보기" }).click();
      await expect(page).toHaveURL("/cart");
    });
  });
}

test.describe("desktop pause", () => {
  test.use(DESKTOP);

  test("toast: the pointer over the toast keeps it open until the pointer leaves", async ({ page }) => {
    await openProduct(page);
    await page.getByRole("button", { name: "장바구니 담기" }).click();
    await expect(toast(page)).toBeVisible();

    const progress = toast(page).locator("[aria-hidden]").last();
    await expect(progress).toHaveCSS("animation-play-state", "running");
    await toast(page).hover();
    // The time-left bar along the bottom edge holds while the toast is held.
    await expect(progress).toHaveCSS("animation-play-state", "paused");
    await page.clock.fastForward(WELL_PAST_ANY_TOAST);
    await expect(toast(page)).toBeVisible();

    await page.mouse.move(0, 0);
    await page.clock.fastForward(WELL_PAST_ANY_TOAST);
    await expect(toast(page)).toHaveCount(0);
  });

  test("toast: keyboard focus in the toast keeps it open, and closing returns focus to the button", async ({ page }) => {
    await openProduct(page);
    const add = page.getByRole("button", { name: "장바구니 담기" });
    // From the keyboard: Safari does not focus a clicked button, so a click leaves no focus to return to.
    await add.focus();
    await page.keyboard.press("Enter");
    await toast(page).getByRole("button", { name: "닫기" }).focus();

    await page.clock.fastForward(WELL_PAST_ANY_TOAST);
    await expect(toast(page)).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(toast(page)).toHaveCount(0);
    await expect(add).toBeFocused();
  });
});
