import { expect, test } from "@playwright/test";
import { API_BASE_URL } from "./env";
import { createUser, findProduct, getCartViaApi, mailedLink, mailTo, signIn } from "./support";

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

test("auth: signup from a protected page goes on from the mailed link, signs in and returns there", async ({ page, request }) => {
  const email = `e2e-signup-${crypto.randomUUID()}@example.com`;
  await page.goto("/cart");
  await expect(page).toHaveURL("/login?next=%2Fcart");
  await page.getByRole("main").getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL("/signup?next=%2Fcart");

  await page.getByLabel("이메일").fill(email);
  await page.getByRole("button", { name: "가입 메일 받기" }).click();
  // The notice takes the focus, and the form keeps the email for sending the mail again.
  await expect(page.getByRole("main").getByRole("status")).toContainText(`${email} 주소로 메일을 보냈습니다.`);
  await expect(page.getByRole("main").getByRole("status")).toBeFocused();
  await expect(page.getByLabel("이메일")).toHaveValue(email);
  await expect(page.getByRole("button", { name: "메일 다시 받기" })).toBeVisible();

  await page.goto(await mailedLink(request, email, "/signup"));
  await page.getByLabel("이름").fill("새 사용자");
  await page.locator("#new-password").fill("new-password-1");
  await page.getByRole("button", { name: "회원가입", exact: true }).click();

  await expect(page).toHaveURL("/cart");
  await expect(page.getByText("장바구니가 비어 있습니다.")).toBeVisible();
});

test("auth: login keeps the backend's session cookies as the backend set them, and logout ends the session and deletes them", async ({ page, request }) => {
  const user = await createUser(request);
  await page.goto("/login");
  await page.getByLabel("이메일").fill(user.email);
  await page.locator("#current-password").fill(user.password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();

  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === "SESSION")!;
  // AU-09: HttpOnly, SameSite=Lax, Path=/ and no Max-Age; the CSRF token is not HttpOnly.
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/", expires: -1 });
  expect(cookies.find((cookie) => cookie.name === "XSRF-TOKEN")).toMatchObject({ httpOnly: false, sameSite: "Lax", path: "/" });
  // The session is a new one, not the one the signup started.
  expect(decodeURIComponent(session.value)).not.toBe(user.session);

  // AU-08: the header's 로그아웃 is a POST with the CSRF token, so it reaches the backend.
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();
  const left = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(left).not.toContain("SESSION");
  expect(left).not.toContain("XSRF-TOKEN");
  const me = await request.get(`${API_BASE_URL}/api/v1/me`, { headers: { Cookie: `SESSION=${decodeURIComponent(session.value)}` } });
  expect(me.status()).toBe(401);
});

test("auth: a waiting add to cart happens when the signup it started finishes from the mailed link", async ({ page, request }) => {
  const email = `e2e-signup-${crypto.randomUUID()}@example.com`;
  const product = await findProduct(request, (item) => item.stockQuantity >= 10 && item.maxPerOrder >= 2);
  await page.goto(`/products/${product.id}`);
  await page.getByLabel("수량").selectOption("2");
  await page.getByRole("button", { name: "장바구니 담기" }).click();
  await page.getByRole("dialog", { name: "로그인" }).getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL(/\/signup\?next=/);
  await page.getByRole("main").getByLabel("이메일").fill(email);
  await page.getByRole("button", { name: "가입 메일 받기" }).click();
  await expect(page.getByRole("main").getByRole("status")).toBeVisible();

  await page.goto(await mailedLink(request, email, "/signup"));
  await page.getByLabel("이름").fill("새 사용자");
  await page.locator("#new-password").fill("new-password-1");
  await page.getByRole("button", { name: "회원가입", exact: true }).click();

  await expect(page).toHaveURL(`/products/${product.id}`);
  await expect(page.getByRole("region", { name: "알림" })).toContainText("장바구니에 2개를 담았습니다.");
});

test("auth: a forgotten password is changed from the mailed link, which ends the login in every browser", async ({ page, request }) => {
  const user = await createUser(request);
  await signIn(page.context(), user);
  await page.goto("/orders");
  await expect(page.getByRole("heading", { level: 1, name: "주문 내역" })).toBeVisible();

  // The way in is under the login form.
  await page.goto("/login");
  await page.getByRole("main").getByRole("link", { name: "비밀번호를 잊으셨나요?" }).click();
  await expect(page).toHaveURL("/password-reset");
  await page.getByLabel("이메일").fill(user.email);
  await page.getByRole("button", { name: "재설정 메일 받기" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText(`${user.email} 주소로 메일을 보냈습니다.`);

  await page.goto(await mailedLink(request, user.email, "/password-reset"));
  await page.locator("#new-password").fill("changed-password-1");
  await page.getByRole("button", { name: "비밀번호 바꾸기" }).click();
  const done = page.getByRole("main").getByRole("status");
  await expect(done).toContainText("비밀번호를 바꿨습니다.");
  await expect(done).toBeFocused();
  await expect(page.getByRole("banner").getByRole("button", { name: "로그아웃" })).toHaveCount(0);
  const me = await request.get(`${API_BASE_URL}/api/v1/me`, { headers: { Cookie: `SESSION=${user.session}` } });
  expect(me.status()).toBe(401);

  await done.getByRole("link", { name: "로그인" }).click();
  const dialog = page.getByRole("dialog", { name: "로그인" });
  await dialog.getByLabel("이메일").fill(user.email);
  await dialog.locator('input[autocomplete="current-password"]').fill("changed-password-1");
  await dialog.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
});

test("auth: the forms that set a password name the account right before it, so a password manager saves it under the email", async ({ page, request }) => {
  const user = await createUser(request);
  const fresh = `e2e-${crypto.randomUUID()}@example.com`;
  for (const [path, email, button] of [
    ["/signup", fresh, "가입 메일 받기"],
    ["/password-reset", user.email, "재설정 메일 받기"],
  ] as const) {
    await page.goto(path);
    await page.getByLabel("이메일").fill(email);
    await page.getByRole("button", { name: button }).click();
    await page.goto(await mailedLink(request, email, path));

    const account = page.getByRole("main").getByLabel("이메일");
    await expect(account).toHaveValue(email);
    await expect(account).toHaveAttribute("autocomplete", "username");
    await expect(account).not.toBeEditable();
    const fields = await page.locator("main form").evaluate((form: HTMLFormElement) =>
      [...form.elements].filter((element) => element instanceof HTMLInputElement && element.type !== "hidden").map((element) => element.id),
    );
    expect(fields.slice(-2)).toEqual(["email", "new-password"]);
  }
});

test("auth: a login without a password shows the field's own message, not the browser's bubble, and moves there", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
  const dialog = page.getByRole("dialog", { name: "로그인" });
  const password = dialog.locator('input[autocomplete="current-password"]');
  await dialog.getByLabel("이메일").fill("someone@example.com");
  // The browser shows its bubble unless the invalid event is cancelled.
  await password.evaluate((input) => input.addEventListener("invalid", (event) => (input.dataset.bubble = event.defaultPrevented ? "cancelled" : "shown")));
  await dialog.getByLabel("이메일").press("Enter");

  await expect(password).toHaveAttribute("data-bubble", "cancelled");
  await expect(password).toBeFocused();
  await expect(dialog.getByText("비밀번호를 입력해 주세요.")).toBeVisible();
});

test("auth: asking to reset the password of an unknown email answers the same, and only the mail says so", async ({ page, request }) => {
  const email = `e2e-nobody-${crypto.randomUUID()}@example.com`;
  await page.goto("/password-reset");
  await page.getByLabel("이메일").fill(email);
  await page.getByRole("button", { name: "재설정 메일 받기" }).click();

  await expect(page.getByRole("main").getByRole("status")).toContainText(`${email} 주소로 메일을 보냈습니다.`);
  expect(await mailTo(request, email, /가입한 계정이 없습니다/)).not.toContain("token=");
});
