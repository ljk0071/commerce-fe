"use server";

import { refresh } from "next/cache";
import { ApiError } from "@/lib/api/errors";
import { cancelOrder, payOrder } from "@/lib/api/orders";
import type { PaymentMethod } from "@/lib/api/types";
import { failure, invalid, readFields, type FormState } from "@/lib/form-state";
import { parseId } from "@/lib/ids";
import { withSession } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS: readonly PaymentMethod[] = ["CARD", "BANK_TRANSFER"];
/** 422 on payOrder: this page's key already paid with another method, so the refreshed order shows the result. */
const PAY_KEY_REUSED = "이 결제는 이미 다른 결제 수단으로 처리되었습니다. 아래 주문 상태를 확인해 주세요.";

async function run(orderId: number, change: (token: string) => Promise<unknown>, done: string): Promise<FormState> {
  try {
    await withSession(`/orders/${orderId}`, change);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    refresh();
    return failure(error);
  }
  refresh();
  return { status: "success", message: done };
}

export async function payAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const fields = readFields(formData, ["orderId", "idempotencyKey", "method"]);
  const orderId = parseId(fields.orderId);
  const method = METHODS.find((item) => item === fields.method);
  if (orderId === null || !UUID.test(fields.idempotencyKey)) return invalid("페이지를 새로 고친 뒤 다시 시도해 주세요.");
  if (!method) return invalid("결제 수단을 선택해 주세요.");
  const result = await run(orderId, (token) => payOrder(token, orderId, fields.idempotencyKey, method), "결제를 마쳤습니다.");
  return result.status === "error" && result.code === "IDEMPOTENCY_KEY_REUSED" ? { ...result, message: PAY_KEY_REUSED } : result;
}

export async function cancelAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const orderId = parseId(formData.get("orderId"));
  if (orderId === null) return invalid("페이지를 새로 고친 뒤 다시 시도해 주세요.");
  return run(orderId, (token) => cancelOrder(token, orderId), "주문을 취소했습니다.");
}
