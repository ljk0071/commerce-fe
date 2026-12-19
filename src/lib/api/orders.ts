import "server-only";
import type { PageOf, UiPage } from "@/lib/paging";
import { api, call, credentials, type Session } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { ConfirmPaymentRequest, ExpectedCartItem, Order, OrderSummary, PaymentCheckout, ShippingAddress } from "./types";

export const ORDER_PAGE_SIZE = 20;

export async function listOrders(session: Session, page: UiPage): Promise<PageOf<OrderSummary>> {
  const model = await call(
    api.GET("/api/v1/orders", {
      headers: credentials(session),
      params: { query: { page: toApiPage(page), size: ORDER_PAGE_SIZE } },
    }),
  );
  return fromPagedModel(model);
}

/** Returns null when the order does not exist or belongs to someone else. */
export async function getOrder(session: Session, orderId: string): Promise<Order | null> {
  try {
    return await call(
      api.GET("/api/v1/orders/{orderId}", { headers: credentials(session), params: { path: { orderId } } }),
    );
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

/** The same idempotencyKey always yields the same single order. */
/** expectedItems is the cart the shopper reviewed; the backend answers 409 CART_CHANGED when the cart differs now. */
export function createOrder(
  session: Session,
  idempotencyKey: string,
  shippingAddress: ShippingAddress,
  expectedItems: ExpectedCartItem[],
): Promise<Order> {
  return call(
    api.POST("/api/v1/orders", {
      headers: credentials(session),
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: { shippingAddress, expectedItems },
    }),
  );
}

/** What the Toss payment widget needs. Throws ORDER_NOT_PAYABLE unless the order waits for payment. */
export function startPaymentCheckout(session: Session, orderId: string): Promise<PaymentCheckout> {
  return call(
    api.POST("/api/v1/orders/{orderId}/payment/checkout", { headers: credentials(session), params: { path: { orderId } } }),
  );
}

/** Approves the payment Toss authenticated. The same idempotencyKey replays the first answer. */
export function confirmPayment(
  session: Session,
  orderId: string,
  idempotencyKey: string,
  body: ConfirmPaymentRequest,
): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/payment/confirm", {
      headers: credentials(session),
      params: { path: { orderId }, header: { "Idempotency-Key": idempotencyKey } },
      body,
    }),
  );
}

export function cancelOrder(session: Session, orderId: string): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/cancel", { headers: credentials(session), params: { path: { orderId } } }),
  );
}
