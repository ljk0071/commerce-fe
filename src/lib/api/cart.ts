import "server-only";
import { api, call, credentials, type Session } from "./client";
import type { Cart } from "./types";

export function getCart(session: Session): Promise<Cart> {
  return call(api.GET("/api/v1/cart", { headers: credentials(session) }));
}

/** Sets the absolute quantity, so a retry converges to the same cart. */
export function setCartItem(session: Session, productId: string, quantity: number): Promise<Cart> {
  return call(
    api.PUT("/api/v1/cart/items/{productId}", {
      headers: credentials(session),
      params: { path: { productId } },
      body: { quantity },
    }),
  );
}

/** Removes every listed line in one transaction; ids not in the cart are ignored. Sent as ?productId=…&productId=… (one per id). */
export function removeCartItems(session: Session, productIds: string[]): Promise<Cart> {
  return call(
    api.DELETE("/api/v1/cart/items", {
      headers: credentials(session),
      params: { query: { productId: productIds } },
    }),
  );
}

export function removeCartItem(session: Session, productId: string): Promise<Cart> {
  return call(
    api.DELETE("/api/v1/cart/items/{productId}", {
      headers: credentials(session),
      params: { path: { productId } },
    }),
  );
}
