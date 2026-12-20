import { expect, test, type Page } from "@playwright/test";
import { createUser, hydrated, signIn } from "./support";

/** An iPhone as far as the page can tell: a touch screen, and the user agent the gesture looks for. */
const IPHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
} as const;

/**
 * Drags one finger sideways, from one x to another, and lets go. Playwright's touch screen only taps, so the
 * touches are dispatched in the page, one per frame, which is what the gesture reads.
 */
async function swipeBack(page: Page, { from, to, y = 420 }: { from: number; to: number; y?: number }) {
  await page.evaluate(
    async ({ from, to, y }) => {
      const target = document.elementFromPoint(from, y) ?? document.body;
      // Times of a 60 Hz finger, whatever the machine's frames take: the gesture reads the speed from them, and a row
      // let go slowly rolls back to where it was.
      let time = performance.now();
      // A plain event that carries the touch lists. Safari has no Touch or TouchEvent constructor for a page
      // to call, and the gesture reads nothing but these fields.
      const fire = (type: string, x: number) => {
        const touch = { identifier: 1, target, clientX: x, clientY: y, screenX: x, screenY: y, pageX: x, pageY: y };
        const touches = type === "touchend" ? [] : [touch];
        const event = new Event(type, { cancelable: true, bubbles: true });
        Object.assign(event, { touches, targetTouches: touches, changedTouches: [touch] });
        Object.defineProperty(event, "timeStamp", { value: (time += 16) });
        target.dispatchEvent(event);
      };
      const frame = () => new Promise<number>((done) => requestAnimationFrame(done));

      fire("touchstart", from);
      const step = to > from ? 20 : -20;
      for (let x = from + step; step > 0 ? x < to : x > to; x += step) {
        await frame();
        fire("touchmove", x);
      }
      await frame();
      fire("touchmove", to);
      fire("touchend", to);
    },
    { from, to, y },
  );
}

test.describe("iOS swipe back", () => {
  test.use(IPHONE);

  test("iphone: 상품 목록에서 상세로 들어간 뒤 오른쪽으로 밀면 목록으로 돌아온다", async ({ page }) => {
    await page.goto("/");
    const names = page.locator('#all-products ul[role="list"] article h2 a');
    // The gesture is a script. Clicked before the page hydrates, the link loads a page where it may not run yet.
    await hydrated(names.first());
    await names.first().click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);

    await swipeBack(page, { from: 10, to: 250 });

    await expect(page).toHaveURL(/\/$/);
    await expect(names.first()).toBeVisible();
    // The lifted edge shows only while a finger is on the glass.
    await expect(page.locator("body > [aria-hidden]")).toBeHidden();
  });

  test("iphone: 가로로 스크롤하는 큐레이션 줄의 사진 위에서도 끝에서 밀면 뒤로 가고, 왼쪽으로 밀면 줄이 넘어간다", async ({ page }) => {
    await page.goto("/?sort=PRICE_ASC");
    // To the front page through a link, so the tab holds a page behind it for the gesture to find.
    const home = page.getByRole("banner").getByRole("link", { name: "첫마디 홈" });
    await hydrated(home);
    await home.click();
    await expect(page).toHaveURL(/\/$/);

    const row = page.getByRole("region", { name: "새로 들어온 상품" }).locator('ul[role="list"]');
    await row.scrollIntoViewIfNeeded();
    const box = await row.boundingBox();
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 3;
    expect(await page.evaluate(({ y }) => document.elementFromPoint(20, y)?.closest("ul") !== null, { y })).toBe(true);

    // To the left from the edge: the row moves on by hand, and the page stays.
    await swipeBack(page, { from: 50, to: 10, y });
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/$/);

    // To the right from the edge, over a photo in the row: back to the page before.
    await swipeBack(page, { from: 10, to: 250, y });
    await expect(page).toHaveURL(/sort=PRICE_ASC/);
    await expect(page.locator("body > [aria-hidden]")).toBeHidden();
  });

  test("iphone: 제스처가 켜진 화면에서도 하단 구매 바의 왼쪽 끝 탭이 눌린다", async ({ page, context, request }) => {
    const user = await createUser(request);
    await signIn(context, user);
    await page.goto("/");
    const name = page.locator('#all-products ul[role="list"] article h2 a').first();
    await hydrated(name);
    await name.click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}$/);

    // The gesture takes every touch that lands this close to the left edge, which is where the bar's button
    // starts on a phone, and it owes the page a press in return.
    const add = page.getByRole("button", { name: "장바구니 담기" });
    const box = await add.boundingBox();
    const x = (box?.x ?? 0) + 6;
    expect(x).toBeLessThan(56);
    await page.touchscreen.tap(x, (box?.y ?? 0) + (box?.height ?? 0) / 2);

    await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
  });
});
