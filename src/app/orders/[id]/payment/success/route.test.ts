import { createServer, type IncomingMessage, type Server } from "node:http";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({
  withSession: (_returnTo: string, fn: (session: { sessionId: string; xsrfToken: string }) => unknown) =>
    fn({ sessionId: "session-id", xsrfToken: "xsrf-token" }),
}));

type Received = { method?: string; url?: string; headers: IncomingMessage["headers"]; body: unknown };
let received: Received[] = [];
let answer: { status: number; body: unknown } = { status: 200, body: {} };
let backend: Server;
let GET: typeof import("./route").GET;

beforeAll(async () => {
  backend = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    received.push({ method: req.method, url: req.url, headers: req.headers, body: text ? JSON.parse(text) : undefined });
    const type = answer.status < 400 ? "application/json" : "application/problem+json";
    res.writeHead(answer.status, { "content-type": type }).end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => backend.listen(0, "127.0.0.1", resolve));
  const address = backend.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  vi.stubEnv("API_BASE_URL", `http://127.0.0.1:${address.port}`);
  ({ GET } = await import("./route"));
});

afterAll(() => {
  vi.unstubAllEnvs();
  backend.close();
});

beforeEach(() => {
  received = [];
  answer = { status: 200, body: { id: ORDER, status: "PAID" } };
});

const ORDER = "019b2d6e-7c11-7a3f-9e51-3c0e8d2b4f61";
const QUERY = "paymentType=NORMAL&orderId=20261124-000031-abcdefgh&paymentKey=tgen_20261124abc&amount=32700";
const succeed = (id: string, query = QUERY) =>
  GET(new NextRequest(`http://localhost:3000/orders/${id}/payment/success?${query}`), { params: Promise.resolve({ id }) });
const location = (response: Response) => new URL(response.headers.get("location")!, "http://localhost:3000");

describe("GET /orders/[id]/payment/success", () => {
  it("confirms the payment with a UUID Idempotency-Key from paymentKey and sends the browser to the order", async () => {
    const response = await succeed(ORDER);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`/orders/${ORDER}?paid=1`);
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      method: "POST",
      url: `/api/v1/orders/${ORDER}/payment/confirm`,
      body: { paymentKey: "tgen_20261124abc", tossOrderId: "20261124-000031-abcdefgh", amount: 32_700 },
    });
    expect(received[0]!.headers.cookie).toBe("SESSION=session-id; XSRF-TOKEN=xsrf-token");
    expect(received[0]!.headers["x-xsrf-token"]).toBe("xsrf-token");
    expect(received[0]!.headers["idempotency-key"]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("sends the same Idempotency-Key when the browser loads the successUrl again, and another for another paymentKey", async () => {
    await succeed(ORDER);
    await succeed(ORDER);
    await succeed(ORDER, QUERY.replace("tgen_20261124abc", "tgen_other"));

    const keys = received.map((request) => request.headers["idempotency-key"]);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it.each([
    ["PAYMENT_REJECTED", 409, { code: "PAYMENT_REJECTED", tossCode: "REJECT_CARD_PAYMENT", detail: "한도초과 혹은 잔액부족으로 결제에 실패했습니다." }, "REJECT_CARD_PAYMENT"],
    ["PAYMENT_AMOUNT_MISMATCH", 422, { code: "PAYMENT_AMOUNT_MISMATCH", detail: "결제 금액이 주문과 다릅니다." }, "PAYMENT_AMOUNT_MISMATCH"],
    ["ORDER_NOT_PAYABLE", 409, { code: "ORDER_NOT_PAYABLE", detail: "취소된 주문은 결제할 수 없습니다." }, "ORDER_NOT_PAYABLE"],
  ])("sends a %s answer to the fail page with its code and detail", async (_name, status, body, code) => {
    answer = { status, body };

    const target = location(await succeed(ORDER));

    expect(target.pathname).toBe(`/orders/${ORDER}/payment/fail`);
    expect(Object.fromEntries(target.searchParams)).toEqual({ code, message: body.detail });
  });

  it.each([
    ["the backend fails", 503, "INTERNAL_ERROR"],
    ["another request is still working on the order", 409, "CONFLICT"],
  ])("offers to repeat the confirm when %s, since the same key cannot charge twice", async (_name, status, code) => {
    answer = { status, body: { code, detail: "잠시 후 다시 시도해 주세요." } };

    const target = location(await succeed(ORDER));

    expect(target.searchParams.get("code")).toBe(code);
    expect(target.searchParams.get("retry")).toBe(`/orders/${ORDER}/payment/success?${QUERY}`);
  });

  it.each([
    ["a fractional amount", QUERY.replace("amount=32700", "amount=327.5")],
    ["no paymentKey", QUERY.replace("&paymentKey=tgen_20261124abc", "")],
    ["a Toss order id with a slash", QUERY.replace("orderId=20261124-000031-abcdefgh", "orderId=..%2Fadmin")],
  ])("sends %s to the fail page without calling the backend", async (_name, query) => {
    const target = location(await succeed(ORDER, query));

    expect(target.pathname).toBe(`/orders/${ORDER}/payment/fail`);
    expect(target.searchParams.get("code")).toBe("VALIDATION_FAILED");
    expect(received).toEqual([]);
  });

  it("answers 404 for an order id that is not a positive integer", async () => {
    expect((await succeed("abc")).status).toBe(404);
    expect(received).toEqual([]);
  });
});
