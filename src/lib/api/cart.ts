import "server-only";
import { api, bearer, call } from "./client";
import type { Cart } from "./types";

export function getCart(token: string): Promise<Cart> {
  return call(api.GET("/api/v1/cart", { headers: bearer(token) }));
}

/** Sets the absolute quantity, so a retry converges to the same cart. */
export function setCartItem(token: string, productId: number, quantity: number): Promise<Cart> {
  return call(
    api.PUT("/api/v1/cart/items/{productId}", {
      headers: bearer(token),
      params: { path: { productId } },
      body: { quantity },
    }),
  );
}

/** Removes every listed line in one transaction; ids not in the cart are ignored. Sent as ?productId=1&productId=2. */
export function removeCartItems(token: string, productIds: number[]): Promise<Cart> {
  return call(
    api.DELETE("/api/v1/cart/items", {
      headers: bearer(token),
      params: { query: { productId: productIds } },
    }),
  );
}

export function removeCartItem(token: string, productId: number): Promise<Cart> {
  return call(
    api.DELETE("/api/v1/cart/items/{productId}", {
      headers: bearer(token),
      params: { path: { productId } },
    }),
  );
}
