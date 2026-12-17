import "server-only";
import { cookies, headers } from "next/headers";
import { setCartItem } from "@/lib/api/cart";
import type { Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { parseId } from "@/lib/ids";
import { secureCookie } from "@/lib/secure-cookie";

/**
 * A cart add that waits for login. A logged-out shopper who presses 장바구니 담기 is asked to log in first; the
 * product and quantity wait here, in a short-lived httpOnly cookie set by that POST, so the add can happen the
 * moment any login finishes (password, sign-up or a social provider). The shopper stays on the product, as after
 * a logged-in add, and the toast confirms it: a one-shot cookie (CART_FLASH_COOKIE) carries the confirmation to
 * the next render, where CartFlash shows it and clears it.
 */
const COOKIE = "pending_add";
/** Read by the browser (CartFlash) and the layout, so it is not httpOnly. It holds only "<time>:<quantity>". */
export const CART_FLASH_COOKIE = "cart_added";
/** Long enough to type a password or go through a provider, short enough not to surprise a later login. */
const MAX_AGE_SECONDS = 10 * 60;

interface PendingAdd {
  productId: string;
  quantity: number;
  /** The product page it was pressed on, and the login's next: the add is kept only for that login. */
  from: string;
}

export async function rememberPendingAdd(productId: string, quantity: number): Promise<string> {
  const from = `/products/${productId}`;
  (await cookies()).set(COOKIE, JSON.stringify({ productId, quantity, from } satisfies PendingAdd), {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie((await headers()).get("host")),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return from;
}

function parse(raw: string | undefined): PendingAdd | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingAdd>;
    if (typeof value.productId !== "string" || parseId(value.productId) === null || !Number.isSafeInteger(value.quantity) || typeof value.from !== "string") return null;
    return value as PendingAdd;
  } catch {
    return null;
  }
}

/**
 * Called right after a login, with where the login was going. If an add was waiting for this login, it is made
 * and a confirmation is left for the next page; the login still goes where it was going, which for an add is
 * the product it was pressed on. Any waiting add is cleared either way, so an abandoned one never fires on a
 * later login. A failed add (sold out since, say) leaves no confirmation, and the form shows the stock again.
 */
export async function completePendingAdd(session: Session, next: string): Promise<string> {
  const jar = await cookies();
  const pending = parse(jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
  if (!pending || pending.from !== next.split(/[?#]/)[0]) return next;
  try {
    await setCartItem(session, pending.productId, pending.quantity);
    jar.set(CART_FLASH_COOKIE, `${Date.now()}:${pending.quantity}`, { sameSite: "lax", path: "/", maxAge: 60 });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
  return next;
}
