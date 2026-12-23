import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  cancelOrderViaApi,
  checkoutViaApi,
  confirmViaApi,
  createOrderViaApi,
  createUser,
  DESKTOP,
  findProduct,
  mailedLink,
  putInCart,
  signIn,
  type TestUser,
  tabKey,
} from "./support";
import { USES_MOCK } from "./env";
import { fakeToss, TOSS_SDK_URL } from "./toss";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const VIEWPORTS = [
  { name: "390x844", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: "1280x800", ...DESKTOP, isMobile: false, hasTouch: false },
] as const;
const SCHEMES = ["light", "dark"] as const;

interface Fixture {
  user: TestUser;
  productId: string;
  orderId: string;
  /** Only the mock's fake Toss approves a made-up paymentKey, so a real backend has no paid order here. */
  paidOrderId: string | null;
  cancelledOrderId: string;
}

let fixture: Fixture;

test.beforeAll(async ({ request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 20);
  const placeOrder = async () => {
    await putInCart(request, user, product.id, 1);
    return createOrderViaApi(request, user);
  };
  const orderId = await placeOrder();
  let paidOrderId: string | null = null;
  if (USES_MOCK) {
    paidOrderId = await placeOrder();
    const { tossOrderId, amount } = await checkoutViaApi(request, user, paidOrderId);
    const paid = await confirmViaApi(request, user, paidOrderId, crypto.randomUUID(), { paymentKey: `tgen_a11y_${paidOrderId}`, tossOrderId, amount: amount.amount });
    expect(paid.status()).toBe(200);
  }
  const cancelledOrderId = await placeOrder();
  await cancelOrderViaApi(request, user, cancelledOrderId);
  await putInCart(request, user, product.id, 2);
  fixture = { user, productId: product.id, orderId, paidOrderId, cancelledOrderId };
});

/** The Toss widget's iframes are third-party content that this app does not control, so axe skips only them. */
const TOSS_IFRAMES = ["#payment-methods iframe", "#payment-agreement iframe"];
const payReady = async (page: Page) => {
  await expect(page.getByRole("button", { name: /결제하기$/ })).not.toHaveAttribute("aria-disabled");
};

interface Screen {
  name: string;
  path: () => string;
  signedIn: boolean;
  /** Runs before navigation, such as routing the Toss SDK. */
  route?: (page: Page) => Promise<unknown>;
  prepare?: (page: Page) => Promise<void>;
  exclude?: string[];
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
  ...(USES_MOCK ? [{ name: "결제 완료 주문 상세", path: () => `/orders/${fixture.paidOrderId}?paid=1`, signedIn: true }] : []),
  { name: "결제", path: () => `/orders/${fixture.orderId}/payment`, signedIn: true, route: (page) => fakeToss(page), prepare: payReady, exclude: TOSS_IFRAMES },
  {
    name: "결제 화면 불러오기 실패",
    path: () => `/orders/${fixture.orderId}/payment`,
    signedIn: true,
    route: (page) => page.route(TOSS_SDK_URL, (route) => route.abort("connectionrefused")),
    prepare: async (page) => {
      await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    },
  },
  { name: "결제할 수 없는 주문", path: () => `/orders/${fixture.cancelledOrderId}/payment`, signedIn: true },
  {
    name: "결제 취소 결과",
    path: () => `/orders/${fixture.orderId}/payment/fail?code=PAY_PROCESS_CANCELED&message=${encodeURIComponent("사용자에 의해 결제가 취소되었습니다.")}`,
    signedIn: true,
  },
  {
    name: "결제 실패 결과",
    path: () => `/orders/${fixture.orderId}/payment/fail?code=REJECT_CARD_PAYMENT&message=${encodeURIComponent("한도초과 혹은 잔액부족으로 결제에 실패했습니다.")}`,
    signedIn: true,
  },
  { name: "주문 내역", path: () => "/orders", signedIn: true },
  { name: "로그인", path: () => "/login", signedIn: false },
  {
    name: "로그인 창",
    path: () => "/",
    signedIn: false,
    prepare: async (page) => {
      await page.getByRole("banner").getByRole("link", { name: "장바구니" }).click();
      await expect(page.getByRole("dialog", { name: "로그인" })).toBeVisible();
    },
  },
  { name: "회원가입", path: () => "/signup", signedIn: false },
  {
    name: "회원가입: 메일의 링크",
    path: () => "/signup",
    signedIn: false,
    prepare: async (page) => {
      const email = `a11y-${crypto.randomUUID()}@example.com`;
      await page.getByLabel("이메일").fill(email);
      await page.getByRole("button", { name: "가입 메일 받기" }).click();
      await page.goto(await mailedLink(page.request, email, "/signup"));
      await expect(page.locator("#new-password")).toBeVisible();
    },
  },
  {
    name: "비밀번호 재설정: 메일을 보낸 뒤",
    path: () => "/password-reset",
    signedIn: false,
    prepare: async (page) => {
      await page.getByLabel("이메일").fill(`a11y-${crypto.randomUUID()}@example.com`);
      await page.getByRole("button", { name: "재설정 메일 받기" }).click();
      await expect(page.getByRole("main").getByRole("status")).toBeVisible();
    },
  },
  {
    name: "비밀번호 재설정: 끝난 링크",
    path: () => "/password-reset?token=any",
    signedIn: false,
    prepare: async (page) => {
      await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    },
  },
  { name: "소셜 로그인 오류", path: () => "/login?error=EMAIL_TAKEN", signedIn: false },
  { name: "없는 페이지", path: () => "/no-such-page", signedIn: false },
  { name: "없는 상품", path: () => "/products/01a05a43-fc00-7000-8900-000000000001", signedIn: false },
];

for (const { name: viewportName, ...device } of VIEWPORTS) {
  for (const colorScheme of SCHEMES) {
    test.describe(`${viewportName} ${colorScheme}`, () => {
      test.use({ ...device, colorScheme });

      for (const screen of SCREENS) {
        test(`a11y: ${screen.name} has no axe violations at ${viewportName} in ${colorScheme}`, async ({ page, context }) => {
          if (screen.signedIn) await signIn(context, fixture.user);
          await screen.route?.(page);
          await page.goto(screen.path());
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await screen.prepare?.(page);

          const builder = new AxeBuilder({ page }).withTags(TAGS);
          for (const selector of screen.exclude ?? []) builder.exclude(selector);
          const { violations } = await builder.analyze();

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
      await screen.route?.(page);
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
  test("a11y: the cancel confirm opened by a click focuses 돌아가기 without a ring, and the first key brings the ring", async ({ page, context, browserName }) => {
    await signIn(context, fixture.user);
    await page.goto(`/orders/${fixture.orderId}`);
    await page.getByRole("button", { name: "주문 취소", exact: true }).click();
    const back = page.getByRole("dialog").getByRole("button", { name: "돌아가기" });
    const ring = () => back.evaluate((element) => getComputedStyle(element).outlineStyle);

    await expect(back).toBeFocused();
    expect(await ring()).toBe("none");

    await page.keyboard.press(tabKey(browserName));
    await page.keyboard.press(`Shift+${tabKey(browserName)}`);
    await expect(back).toBeFocused();
    expect(await ring()).toBe("solid");
  });

  test("a11y: skip link moves focus to the main heading", async ({ page, browserName }) => {
    await page.goto("/");
    await page.keyboard.press(tabKey(browserName));
    const skip = page.getByRole("link", { name: "본문 바로가기" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("a11y: tabbing from the top reaches the wordmark and then the search field", async ({ page, browserName }) => {
    await page.goto("/");

    await page.keyboard.press(tabKey(browserName));
    await expect(page.getByRole("link", { name: "본문 바로가기" })).toBeFocused();
    await page.keyboard.press(tabKey(browserName));
    await expect(page.getByRole("banner").getByRole("link", { name: "첫마디 홈" })).toBeFocused();
    await page.keyboard.press(tabKey(browserName));
    await expect(page.getByRole("searchbox", { name: "상품 검색" })).toBeFocused();
  });

  test("a11y: keyboard focus is visible on links, buttons and inputs", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    const targets = [
      page.getByRole("link", { name: "본문 바로가기" }),
      header.getByRole("link", { name: "첫마디 홈" }),
      page.getByRole("searchbox", { name: "상품 검색" }),
      header.getByRole("button", { name: "검색" }),
      header.getByRole("link", { name: "장바구니" }),
      header.getByRole("link", { name: "전체", exact: true }),
      page.getByRole("main").getByRole("link", { name: "최신순" }),
    ];

    for (const target of targets) {
      await target.focus();
      await expect(target).toBeFocused();
      const outline = await target.evaluate((node) => {
        const style = getComputedStyle(node);
        return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThanOrEqual(2);
    }
  });
});
