import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createOrderViaApi, createUser, findProduct, putInCart, signIn, type TestUser } from "./support";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const VIEWPORTS = [
  { name: "390x844", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: "1280x800", viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false },
] as const;
const SCHEMES = ["light", "dark"] as const;

interface Fixture {
  user: TestUser;
  productId: number;
  orderId: number;
}

let fixture: Fixture;

test.beforeAll(async ({ request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  await putInCart(request, user, product.id, 1);
  const orderId = await createOrderViaApi(request, user);
  await putInCart(request, user, product.id, 2);
  fixture = { user, productId: product.id, orderId };
});

interface Screen {
  name: string;
  path: () => string;
  signedIn: boolean;
  prepare?: (page: Page) => Promise<void>;
}

const SCREENS: Screen[] = [
  { name: "상품 목록", path: () => "/", signedIn: false },
  { name: "검색 결과 없음", path: () => "/?q=존재하지않는상품", signedIn: false },
  { name: "상품 상세", path: () => `/products/${fixture.productId}`, signedIn: true },
  { name: "장바구니", path: () => "/cart", signedIn: true },
  { name: "주문서", path: () => "/checkout", signedIn: true },
  {
    name: "주문서 입력 오류",
    path: () => "/checkout",
    signedIn: true,
    prepare: async (page) => {
      await page.getByRole("textbox", { name: "휴대폰 번호", exact: true }).fill("123");
      await page.getByRole("textbox", { name: "우편번호", exact: true }).focus();
      await expect(page.getByRole("textbox", { name: "휴대폰 번호", exact: true })).toHaveAttribute("aria-invalid", "true");
    },
  },
  { name: "주문 상세", path: () => `/orders/${fixture.orderId}`, signedIn: true },
  {
    name: "주문 취소 확인",
    path: () => `/orders/${fixture.orderId}`,
    signedIn: true,
    prepare: async (page) => {
      await page.getByRole("button", { name: "주문 취소", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  { name: "주문 내역", path: () => "/orders", signedIn: true },
  { name: "로그인", path: () => "/login", signedIn: false },
  { name: "회원가입", path: () => "/signup", signedIn: false },
  { name: "소셜 로그인 오류", path: () => "/login?error=EMAIL_TAKEN", signedIn: false },
  { name: "없는 페이지", path: () => "/no-such-page", signedIn: false },
  { name: "없는 상품", path: () => "/products/999999", signedIn: false },
];

for (const { name: viewportName, ...device } of VIEWPORTS) {
  for (const colorScheme of SCHEMES) {
    test.describe(`${viewportName} ${colorScheme}`, () => {
      test.use({ ...device, colorScheme });

      for (const screen of SCREENS) {
        test(`a11y: ${screen.name} has no axe violations at ${viewportName} in ${colorScheme}`, async ({ page, context }) => {
          if (screen.signedIn) await signIn(context, fixture.user);
          await page.goto(screen.path());
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await screen.prepare?.(page);

          const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();

          expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target.join(" ")) }))).toEqual([]);
        });
      }
    });
  }
}

test.describe("320 CSS px reflow", () => {
  test.use({ viewport: { width: 320, height: 256 }, isMobile: true, hasTouch: true });

  for (const screen of SCREENS) {
    test(`a11y: ${screen.name} reflows at 320 CSS px without sideways scrolling`, async ({ page, context }) => {
      if (screen.signedIn) await signIn(context, fixture.user);
      await page.goto(screen.path());
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await screen.prepare?.(page);

      const { scrollWidth, clientWidth } = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return { scrollWidth, clientWidth };
      });

      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

test.describe("keyboard", () => {
  test("a11y: skip link moves focus to the main heading", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "본문 바로가기" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("a11y: keyboard focus is visible on links, buttons and inputs", async ({ page }) => {
    await page.goto("/");
    const focusables = ["본문 바로가기", "모아 상점", "상품", "장바구니"];
    for (const label of focusables) {
      await page.keyboard.press("Tab");
      const outline = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement!);
        return { style: style.outlineStyle, width: parseFloat(style.outlineWidth), text: document.activeElement!.textContent };
      });
      expect(outline.text).toContain(label);
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThanOrEqual(2);
    }
    await page.getByLabel("상품 검색").focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe("none");
  });
});
