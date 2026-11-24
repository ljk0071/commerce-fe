import type { ConfirmPaymentRequest } from "@/lib/api/types";
import { uuidV5 } from "@/lib/uuid";

const TOSS_ORDER_ID = /^[A-Za-z0-9_-]{6,64}$/;
const AMOUNT = /^(0|[1-9][0-9]{0,15})$/;
const CODE = /^[A-Z0-9_]{1,64}$/;
const MESSAGE_MAX = 200;
/** Toss codes for a buyer who closed or cancelled the payment window. They read as a choice, not an error. */
const CANCEL_CODES: ReadonlySet<string> = new Set(["PAY_PROCESS_CANCELED", "USER_CANCEL"]);
const CONFIRM_KEY_NAMESPACE = "888b1c86-e6cf-46b7-90b5-8e9dfb5ece73";

/**
 * Reads what Toss appends to successUrl: paymentKey, orderId and amount. Toss documents paymentKey as opaque ASCII
 * up to 200 characters; orderId and amount follow ConfirmPaymentRequest. Anything else gives null.
 */
export function parseSuccessQuery(params: URLSearchParams): ConfirmPaymentRequest | null {
  const paymentKey = params.get("paymentKey") ?? "";
  const tossOrderId = params.get("orderId") ?? "";
  const amount = params.get("amount") ?? "";
  if (!/^[\x21-\x7e]{1,200}$/.test(paymentKey) || !TOSS_ORDER_ID.test(tossOrderId) || !AMOUNT.test(amount)) return null;
  const value = Number(amount);
  return Number.isSafeInteger(value) ? { paymentKey, tossOrderId, amount: value } : null;
}

/** The Idempotency-Key for confirmPayment. It derives from paymentKey alone, so reloading successUrl replays the first try. */
export function confirmIdempotencyKey(paymentKey: string): Promise<string> {
  return uuidV5(paymentKey, CONFIRM_KEY_NAMESPACE);
}

/** retry, when given, is the successUrl path to load again: confirming twice with the same key is safe. */
export function failHref(orderId: number, code: string, message: string, retry?: string): string {
  return `/orders/${orderId}/payment/fail?${new URLSearchParams({ code, message, ...(retry && { retry }) })}`;
}

/** Keeps retry only when it is this order's successUrl path. */
export function parseRetry(orderId: number, retry: unknown): string | null {
  if (typeof retry !== "string" || !retry.startsWith(`/orders/${orderId}/payment/success?`)) return null;
  const url = new URL(retry, "http://same-origin.invalid");
  return url.origin === "http://same-origin.invalid" && parseSuccessQuery(url.searchParams) ? `${url.pathname}${url.search}` : null;
}

export interface PaymentFailure {
  code: string | null;
  cancelled: boolean;
  title: string;
  message: string;
}

/** Reads failUrl's code and message, which Toss or our success handler set. Both are untrusted text from the URL. */
export function parseFailQuery(code: unknown, message: unknown): PaymentFailure {
  const safeCode = typeof code === "string" && CODE.test(code) ? code : null;
  const text = typeof message === "string" ? [...message.replace(/[\p{Cc}\p{Cf}]/gu, " ").trim()].slice(0, MESSAGE_MAX).join("") : "";
  if (safeCode !== null && CANCEL_CODES.has(safeCode)) {
    return { code: safeCode, cancelled: true, title: "결제를 취소했습니다", message: "결제창을 닫아 결제하지 않았습니다." };
  }
  return { code: safeCode, cancelled: false, title: "결제하지 못했습니다", message: text || "결제를 마치지 못했습니다. 잠시 후 다시 시도해 주세요." };
}
