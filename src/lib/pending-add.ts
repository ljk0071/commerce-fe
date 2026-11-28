import "server-only";
import { cookies } from "next/headers";
import { setCartItem } from "@/lib/api/cart";
import { ApiError } from "@/lib/api/errors";

/**
 * A cart add that waits for login. A logged-out shopper who presses 장바구니 담기 is asked to log in first; the
 * product and quantity wait here, in a short-lived httpOnly cookie set by that POST, so the add can happen the
 * moment any login finishes (password, sign-up or a social provider) and the shopper lands on the cart.
 */
const COOKIE = "pending_add";
/** Long enough to type a password or go through a provider, short enough not to surprise a later login. */
const MAX_AGE_SECONDS = 10 * 60;

interface PendingAdd {
  productId: number;
  quantity: number;
  /** The product page it was pressed on, and the login's next: the add is kept only for that login. */
  from: string;
}

export async function rememberPendingAdd(productId: number, quantity: number): Promise<string> {
  const from = `/products/${productId}`;
  (await cookies()).set(COOKIE, JSON.stringify({ productId, quantity, from } satisfies PendingAdd), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return from;
}

function parse(raw: string | undefined): PendingAdd | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingAdd>;
    if (!Number.isSafeInteger(value.productId) || !Number.isSafeInteger(value.quantity) || typeof value.from !== "string") return null;
    return value as PendingAdd;
  } catch {
    return null;
  }
}

/**
 * Called right after a login, with where the login was going. If an add was waiting for this login, it is made
 * and the shopper goes to the cart; if the add fails (sold out since, say), they go back to the product. Any
 * waiting add is cleared either way, so an abandoned one never fires on a later login.
 */
export async function completePendingAdd(token: string, next: string): Promise<string> {
  const jar = await cookies();
  const pending = parse(jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
  if (!pending || pending.from !== next.split(/[?#]/)[0]) return next;
  try {
    await setCartItem(token, pending.productId, pending.quantity);
    return "/cart";
  } catch (error) {
    if (error instanceof ApiError) return next;
    throw error;
  }
}
