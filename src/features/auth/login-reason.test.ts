import { expect, test } from "vitest";
import { loginReason } from "./login-reason";

test("names the place the reader was headed", () => {
  expect(loginReason("/cart")).toBe("장바구니를 보려면 로그인해 주세요.");
  expect(loginReason("/orders")).toBe("주문 내역을 보려면 로그인해 주세요.");
  expect(loginReason("/orders/12?paid=1")).toBe("주문 내역을 보려면 로그인해 주세요.");
  expect(loginReason("/orders/12/payment/success?paymentKey=k")).toBe("결제를 마치려면 결제한 계정으로 로그인해 주세요.");
  expect(loginReason("/checkout")).toBe("주문하려면 로그인해 주세요.");
  expect(loginReason("/products/7")).toBe("장바구니에 담으려면 로그인해 주세요.");
});

test("anywhere else gets a general line", () => {
  expect(loginReason("/")).toBe("로그인하고 계속 쇼핑하세요.");
  expect(loginReason("/cartography")).toBe("로그인하고 계속 쇼핑하세요.");
});
