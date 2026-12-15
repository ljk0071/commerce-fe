"use server";

import { refresh } from "next/cache";
import { ApiError } from "@/lib/api/errors";
import { cancelOrder } from "@/lib/api/orders";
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
