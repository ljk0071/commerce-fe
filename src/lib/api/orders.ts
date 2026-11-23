import "server-only";
import type { PageOf, UiPage } from "@/lib/paging";
import { api, bearer, call } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { Order, OrderSummary, PaymentMethod, ShippingAddress } from "./types";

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

export function payOrder(token: string, orderId: number, idempotencyKey: string, method: PaymentMethod): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/payment", {
      headers: bearer(token),
      params: { path: { orderId }, header: { "Idempotency-Key": idempotencyKey } },
      body: { method },
    }),
  );
}

export function cancelOrder(token: string, orderId: number): Promise<Order> {
  return call(
    api.POST("/api/v1/orders/{orderId}/cancel", { headers: bearer(token), params: { path: { orderId } } }),
  );
}
