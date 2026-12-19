"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { createOrder } from "@/lib/api/orders";
import type { ExpectedCartItem, Order, ShippingAddress } from "@/lib/api/types";
import { failure, invalid, readFields, type FormState } from "@/lib/form-state";
import { getSession } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADDRESS_FIELDS = ["recipient", "phone", "postalCode", "address1", "address2", "memo"] as const;
/** The contract's cap on expectedItems. */
const MAX_LINES = 100;

/** The cart lines the form was rendered with, as the hidden JSON field carries them, or null when tampered. */
function parseExpectedItems(raw: string): ExpectedCartItem[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_LINES) return null;
  const items: ExpectedCartItem[] = [];
  for (const item of parsed as unknown[]) {
    if (typeof item !== "object" || item === null) return null;
    const { productId, quantity } = item as Record<string, unknown>;
    if (typeof productId !== "string" || !UUID.test(productId) || !Number.isInteger(quantity) || (quantity as number) < 1) return null;
    items.push({ productId, quantity: quantity as number });
  }
  return items;
}

/**
 * Creates the order from the cart the shopper reviewed. The form creates its idempotencyKey once per mount and
 * sends it on every retry, so double submits and retries after a network error resolve to one order.
 * A session that ended answers "UNAUTHORIZED" with the values instead of leaving for the login page, so the form
 * can log in over itself and keep what was typed.
 */
export async function placeOrder(_previous: FormState, formData: FormData): Promise<FormState> {
  const { idempotencyKey, expectedItems: rawItems, ...raw } = readFields(formData, ["idempotencyKey", "expectedItems", ...ADDRESS_FIELDS]);
  const values = Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, value.trim()])) as typeof raw;
  const expectedItems = parseExpectedItems(rawItems);
  if (!UUID.test(idempotencyKey) || expectedItems === null) return invalid("주문서를 새로 고친 뒤 다시 주문해 주세요.");

  const address: ShippingAddress = {
    recipient: values.recipient,
    phone: values.phone,
    postalCode: values.postalCode,
    address1: values.address1,
    ...(values.address2 ? { address2: values.address2 } : {}),
    ...(values.memo ? { memo: values.memo } : {}),
  };

  let order: Order;
  try {
    const session = await getSession();
    if (!session) throw new ApiError(401, "UNAUTHORIZED", "");
    order = await createOrder(session, idempotencyKey, address, expectedItems);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.code === "UNAUTHORIZED") {
      return failure(new ApiError(401, "UNAUTHORIZED", "로그인이 끝났습니다. 다시 로그인하면 입력한 배송지 그대로 주문할 수 있습니다."), values);
    }
    // Shows the cart as it is now, so the shopper reviews it before ordering again.
    if (error.code === "CART_CHANGED") refresh();
    return failure(error, values);
  }
  redirect(`/orders/${order.id}`);
}
