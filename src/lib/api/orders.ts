import "server-only";
import type { PageOf, UiPage } from "@/lib/paging";
import { api, bearer, call } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { ConfirmPaymentRequest, Order, OrderSummary, PaymentCheckout, ShippingAddress } from "./types";

export const ORDER_PAGE_SIZE = 20;

export async function listOrders(token: string, page: UiPage): Promise<PageOf<OrderSummary>> {
  const model = await call(
    api.GET("/api/v1/orders", {
      headers: bearer(token),
      params: { query: { page: toApiPage(page), size: ORDER_PAGE_SIZE } },
    }),
  );
  return fromPagedModel(model);
}

/** Returns null when the order does not exist or belongs to someone else. */
export async function getOrder(token: string, orderId: number): Promise<Order | null> {
  try {
    return await call(
      api.GET("/api/v1/orders/{orderId}", { headers: bearer(token), params: { path: { orderId } } }),
    );
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

/** The same idempotencyKey always yields the same single order. */
export function createOrder(token: string, idempotencyKey: string, shippingAddress: ShippingAddress): Promise<Order> {
  return call(
    api.POST("/api/v1/orders", {
      headers: bearer(token),
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: { shippingAddress },
    }),
  );
}

/** What the Toss payment widget needs. Throws ORDER_NOT_PAYABLE unless the order waits for payment. */
export function startPaymentCheckout(token: string, orderId: number): Promise<PaymentCheckout> {
  return call(
    api.POST("/api/v1/orders/{orderId}/payment/checkout", { headers: bearer(token), params: { path: { orderId } } }),
  );
}

/** Approves the payment Toss authenticated. The same idempotencyKey replays the first answer. */
export function confirmPayment(
  token: string,
  orderId: number,
  idempotencyKey: string,
  body: ConfirmPaymentRequest,
): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/payment/confirm", {
      headers: bearer(token),
      params: { path: { orderId }, header: { "Idempotency-Key": idempotencyKey } },
      body,
    }),
  );
}

export function cancelOrder(token: string, orderId: number): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/cancel", { headers: bearer(token), params: { path: { orderId } } }),
  );
}
