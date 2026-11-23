import { expect, test } from "@playwright/test";
import { createUser, findProduct } from "./support";

test("auth: logged-out add to cart goes to login and comes back to the product", async ({ page, request }) => {
  const user = await createUser(request);
  const product = await findProduct(request, (item) => item.stockQuantity >= 10);
  await page.goto(`/products/${product.id}`);

  await page.getByRole("button", { name: "장바구니 담기" }).click();
  await expect(page).toHaveURL(`/login?next=%2Fproducts%2F${product.id}`);
  await page.getByLabel("이메일").fill(user.email);
  await page.locator("#current-password").fill(user.password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();

  await expect(page).toHaveURL(`/products/${product.id}`);
  await page.getByRole("button", { name: "장바구니 담기" }).click();
  await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 1개를 담았습니다.");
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
