"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { createOrder } from "@/lib/api/orders";
import type { Order, ShippingAddress } from "@/lib/api/types";
import { failure, invalid, readFields, type FormState } from "@/lib/form-state";
import { withSession } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADDRESS_FIELDS = ["recipient", "phone", "postalCode", "address1", "address2", "memo"] as const;

/**
 * Creates the order from the current cart. The form creates its idempotencyKey once per mount and
 * sends it on every retry, so double submits and retries after a network error resolve to one order.
 */
export async function placeOrder(_previous: FormState, formData: FormData): Promise<FormState> {
  const { idempotencyKey, ...raw } = readFields(formData, ["idempotencyKey", ...ADDRESS_FIELDS]);
  const values = Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, value.trim()])) as typeof raw;
  if (!UUID.test(idempotencyKey)) return invalid("주문서를 새로 고친 뒤 다시 주문해 주세요.");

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
    order = await withSession("/checkout", (session) => createOrder(session, idempotencyKey, address));
  } catch (error) {
    if (error instanceof ApiError) return failure(error, values);
    throw error;
  }
  redirect(`/orders/${order.id}`);
}
