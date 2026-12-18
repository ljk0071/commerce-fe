"use server";

import { refresh } from "next/cache";
import { removeCartItem, removeCartItems, setCartItem } from "@/lib/api/cart";
import type { Session } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { failure, invalid, type FormState } from "@/lib/form-state";
import { parseCount, parseId } from "@/lib/ids";
import { rememberPendingAdd } from "@/lib/pending-add";
import { safeLoginHref } from "@/lib/safe-next";
import { forgetSession, getSession, withSession } from "@/lib/session";

function readLine(formData: FormData) {
  const productId = parseId(formData.get("productId"));
  const quantity = parseCount(formData.get("quantity"));
  return { productId, quantity };
}

/** Refreshes on failure too, so a 409 OUT_OF_STOCK shows the new CartItem.maxQuantity next to its message. */
async function changeCart(returnTo: string, change: (session: Session) => Promise<unknown>): Promise<FormState | null> {
  try {
    await withSession(returnTo, change);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    refresh();
    return failure(error);
  }
  refresh();
  return null;
}

/** An add made while logged out: the form opens the login dialog at href, and the add waits for that login. */
export type AddToCartState = FormState | { status: "login"; href: string };

async function askToLogin(productId: string, quantity: number): Promise<AddToCartState> {
  return { status: "login", href: safeLoginHref(await rememberPendingAdd(productId, quantity)) };
}

/**
 * Sets the cart line to the chosen quantity. Logged out, or with a session the backend no longer accepts, it
 * keeps the add for after login and tells the form to open the login dialog; the login then makes the add and
 * goes to the cart.
 */
export async function addToCart(_previous: AddToCartState, formData: FormData): Promise<AddToCartState> {
  const { productId, quantity } = readLine(formData);
  if (productId === null || quantity === null) return invalid("수량을 다시 선택해 주세요.");
  const session = await getSession();
  if (!session) return askToLogin(productId, quantity);
  try {
    await setCartItem(session, productId, quantity);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.code === "UNAUTHORIZED") {
      // The page re-renders logged out, so the header offers 로그인 and the form keeps the dialog open.
      await forgetSession();
      return askToLogin(productId, quantity);
    }
    refresh();
    return failure(error);
  }
  refresh();
  return { status: "success", message: `장바구니에 ${quantity}개를 담았습니다.` };
}

export async function updateCartQuantity(_previous: FormState, formData: FormData): Promise<FormState> {
  const { productId, quantity } = readLine(formData);
  if (productId === null || quantity === null) return invalid("수량을 다시 선택해 주세요.");
  const failed = await changeCart("/cart", (session) => setCartItem(session, productId, quantity));
  return failed ?? { status: "success", message: `수량을 ${quantity}개로 바꿨습니다.` };
}

export async function removeFromCart(_previous: FormState, formData: FormData): Promise<FormState> {
  const productId = parseId(formData.get("productId"));
  if (productId === null) return invalid("상품을 다시 선택해 주세요.");
  const failed = await changeCart("/cart", (session) => removeCartItem(session, productId));
  return failed ?? { status: "success", message: "상품을 장바구니에서 삭제했습니다." };
}

/** The contract's cap on one removeCartItems call. A cart this long is not one a person ticks by hand. */
const MAX_REMOVE = 100;

/** "선택 삭제": the ticked lines' checkboxes belong to this form, so it works before hydration too. */
export async function removeSelectedFromCart(_previous: FormState, formData: FormData): Promise<FormState> {
  const ids = formData.getAll("productId").map(parseId);
  const productIds = [...new Set(ids.filter((id) => id !== null))];
  if (productIds.length === 0 || productIds.length !== ids.length) return invalid("삭제할 상품을 골라 주세요.");
  if (productIds.length > MAX_REMOVE) return invalid(`한 번에 ${MAX_REMOVE}개까지 삭제할 수 있습니다.`);
  const failed = await changeCart("/cart", (session) => removeCartItems(session, productIds));
  return failed ?? { status: "success", message: `상품 ${productIds.length}개를 장바구니에서 삭제했습니다.` };
}
