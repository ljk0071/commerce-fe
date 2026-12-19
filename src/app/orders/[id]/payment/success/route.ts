import type { NextRequest } from "next/server";
import { confirmIdempotencyKey, failHref, parseSuccessQuery } from "@/features/payment/toss-return";
import { ApiError } from "@/lib/api/errors";
import { confirmPayment } from "@/lib/api/orders";
import { parseId } from "@/lib/ids";
import { safeLoginHref } from "@/lib/safe-next";
import { withSession } from "@/lib/session";

const seeOther = (location: string) => new Response(null, { status: 303, headers: { Location: location } });

/**
 * Toss's successUrl. It asks the backend to confirm the payment and sends the browser on: to the order on 200,
 * to the fail page with the backend's code and message otherwise. The backend checks amount and order id.
 * Toss sends the browser here from its own site, so this GET sends the CSRF token without an Origin to check; what
 * guards it is that the backend confirms only a payment Toss authenticated for this order and amount.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/orders/[id]/payment/success">) {
  const orderId = parseId((await ctx.params).id);
  if (orderId === null) return new Response("Not Found", { status: 404 });
  const query = parseSuccessQuery(request.nextUrl.searchParams);
  if (!query) return seeOther(failHref(orderId, "VALIDATION_FAILED", "결제 결과를 읽지 못했습니다. 다시 결제해 주세요."));

  const idempotencyKey = await confirmIdempotencyKey(query.paymentKey);
  try {
    await withSession(`${request.nextUrl.pathname}${request.nextUrl.search}`, (session) =>
      confirmPayment(session, orderId, idempotencyKey, query),
    );
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    // The order is someone else's: this browser is logged in to another account than the one that paid. Logging in
    // to the paying account comes back here and confirms, if within the 10 minutes Toss waits for a confirm.
    if (error.code === "NOT_FOUND") return seeOther(safeLoginHref(`${request.nextUrl.pathname}${request.nextUrl.search}`));
    // CONFLICT: another request is still working on this order, so the same confirm can succeed in a moment.
    const retry = error.code === "INTERNAL_ERROR" || error.code === "CONFLICT" ? `${request.nextUrl.pathname}${request.nextUrl.search}` : undefined;
    return seeOther(failHref(orderId, error.tossCode ?? error.code, error.message, retry));
  }
  return seeOther(`/orders/${orderId}?paid=1`);
}
