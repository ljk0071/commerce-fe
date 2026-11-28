import { expect, test } from "@playwright/test";
import { createUser, findProduct, getCartViaApi } from "./support";

test("auth: logged out, 장바구니 담기 opens the login dialog; logging in adds the item and confirms it on the product page, as a logged-in add does", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 10 && item.maxPerOrder >= 2);
  await page.goto("/");
  await page.goto(`/products/${product.id}`);
  await page.getByLabel("수량").selectOption("2");

  await page.getByRole("button", { name: "장바구니 담기" }).click();

  const dialog = page.getByRole("dialog", { name: "로그인" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("장바구니에 담으려면 로그인해 주세요.");
  // The dialog opens over the page without a new URL or history entry.
  await expect(page).toHaveURL(`/products/${product.id}`);
  await dialog.getByLabel("이메일").fill(user.email);
  await dialog.locator('input[autocomplete="current-password"]').fill(user.password);
  await dialog.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 2개를 담았습니다.");
  await expect(page).toHaveURL(`/products/${product.id}`);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
  const cart = await getCartViaApi(request, user);
  expect(cart.items.map((item) => [item.productId, item.quantity])).toEqual([[product.id, 2]]);

  // Nothing of the login is left in the history: back is the page before the product.
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("auth: an add left behind by closing the login dialog does not happen on a later login", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 10);
  await page.goto(`/products/${product.id}`);
  await page.getByRole("button", { name: "장바구니 담기" }).click();
  await expect(page.getByRole("dialog", { name: "로그인" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(`/products/${product.id}`);

  await page.getByRole("banner").getByRole("link", { name: "장바구니" }).click();
  const dialog = page.getByRole("dialog", { name: "로그인" });
  await dialog.getByLabel("이메일").fill(user.email);
  await dialog.locator('input[autocomplete="current-password"]').fill(user.password);
  await dialog.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page).toHaveURL("/cart");
  await expect(page.getByText("장바구니가 비어 있습니다.")).toBeVisible();
});

test("auth: logged out, 장바구니 in the header opens the login dialog over the page and goes on to the cart", async ({ page, request }) => {
  const user = await createUser(request);
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "장바구니" }).click();

  const dialog = page.getByRole("dialog", { name: "로그인" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("장바구니를 보려면 로그인해 주세요.");
  await expect(page).toHaveURL("/login?next=%2Fcart");
  // The front page is still underneath.
  await expect(page.locator("#all-products")).toBeAttached();

  await dialog.getByLabel("이메일").fill(user.email);
  await dialog.locator('input[autocomplete="current-password"]').fill(user.password);
  await dialog.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page).toHaveURL("/cart");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("장바구니가 비어 있습니다.")).toBeVisible();
});

test("auth: closing the login dialog leaves the reader where they were", async ({ page }) => {
  await page.goto("/?sort=PRICE_ASC");
  await page.getByRole("banner").getByRole("link", { name: "주문 내역" }).click();
  const dialog = page.getByRole("dialog", { name: "로그인" });
  await expect(dialog).toContainText("주문 내역을 보려면 로그인해 주세요.");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/?sort=PRICE_ASC");

  await page.getByRole("banner").getByRole("link", { name: "주문 내역" }).click();
  await page.getByRole("dialog", { name: "로그인" }).getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/?sort=PRICE_ASC");
});

test("auth: wrong password shows the error and keeps the email", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("이메일").fill("demo@example.com");
  await page.locator("#current-password").fill("wrong-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page.getByRole("main").getByRole("alert")).toContainText("이메일 또는 비밀번호");
  await expect(page.getByLabel("이메일")).toHaveValue("demo@example.com");
});

test("auth: signup from a protected page signs in and returns there", async ({ page }) => {
  await page.goto("/cart");
  await expect(page).toHaveURL("/login?next=%2Fcart");
  await page.getByRole("main").getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL("/signup?next=%2Fcart");

  await page.getByLabel("이메일").fill(`e2e-signup-${Date.now()}@example.com`);
  await page.getByLabel("이름").fill("새 사용자");
  await page.locator("#new-password").fill("new-password-1");
  await page.getByRole("button", { name: "회원가입", exact: true }).click();

  await expect(page).toHaveURL("/cart");
  await expect(page.getByText("장바구니가 비어 있습니다.")).toBeVisible();
});
