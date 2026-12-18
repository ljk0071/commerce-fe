"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { setCartItem } from "@/lib/api/cart";
import { ApiError } from "@/lib/api/errors";
import { cancelOrder, getOrder } from "@/lib/api/orders";
import { failure, invalid, type FormState } from "@/lib/form-state";
import { parseId } from "@/lib/ids";
import { withSession } from "@/lib/session";

export async function cancelAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const orderId = parseId(formData.get("orderId"));
  if (orderId === null) return invalid("페이지를 새로 고친 뒤 다시 시도해 주세요.");
  try {
    await withSession(`/orders/${orderId}`, (session) => cancelOrder(session, orderId));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    refresh();
    return failure(error);
  }
  refresh();
  return { status: "success", message: "주문을 취소했습니다." };
}

/**
 * "주문 상품 다시 담기" for an order that was cancelled unpaid (the deadline passed while paying): ordering emptied
 * the cart, so its lines go back in and the cart opens.
 * shortcut: a line out of stock or gone is skipped without a message, the cart shows what made it in; say which if
 * shoppers ask.
 */
export async function restoreToCart(formData: FormData): Promise<void> {
  const orderId = parseId(formData.get("orderId"));
  if (orderId === null) redirect("/cart");
  await withSession(`/orders/${orderId}`, async (session) => {
    const order = await getOrder(session, orderId);
    for (const line of order?.lines ?? []) {
      try {
        await setCartItem(session, line.productId, line.quantity);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code === "UNAUTHORIZED") throw error;
      }
    }
  });
  redirect("/cart");
}
