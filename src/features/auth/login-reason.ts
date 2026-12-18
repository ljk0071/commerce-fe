/**
 * Why the reader is asked to log in, from where they were headed. Shown above the login form so the request
 * does not come out of nowhere.
 */
export function loginReason(next: string): string {
  const path = next.split(/[?#]/)[0] ?? "/";
  if (path === "/cart") return "장바구니를 보려면 로그인해 주세요.";
  if (/^\/orders\/[^/]+\/payment\/success$/.test(path)) return "결제를 마치려면 결제한 계정으로 로그인해 주세요.";
  if (path === "/orders" || path.startsWith("/orders/")) return "주문 내역을 보려면 로그인해 주세요.";
  if (path === "/checkout") return "주문하려면 로그인해 주세요.";
  if (path.startsWith("/products/")) return "장바구니에 담으려면 로그인해 주세요.";
  return "로그인하고 계속 쇼핑하세요.";
}
