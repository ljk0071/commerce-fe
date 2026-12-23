// Mock Commerce API: a node:http handler that implements every operation in contract/openapi.yaml on in-memory state.
// Like the backend it keeps a server session behind the SESSION cookie and checks the XSRF-TOKEN cookie against the
// X-XSRF-TOKEN header on unsafe methods. The social login browser paths live in oauth.ts; Toss Payments calls go through toss.ts.
import { randomBytes } from 'node:crypto';
import { STATUS_CODES, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import type { components, operations } from '../src/lib/api/schema.ts';
import { byIdDesc, newId } from './ids.ts';
import { createAccountEmails, type Mail } from './mail.ts';
import { BINDING, cookie, createOAuth } from './oauth.ts';
import { createFailureLimit, createRateLimit } from './rate-limit.ts';
import { hashPassword, PAYMENT_WINDOW_MS, seed, type Order, type OrderLine, type Product, type User } from './seed.ts';
import { createFakeToss, type TossFailure, type TossGateway } from './toss.ts';
import { check, type FieldError, type FieldErrors, type Rule, type Shape } from './validate.ts';

type Schemas = components['schemas'];
type Money = Schemas['Money'];
type OrderStatus = Schemas['OrderStatus'];
type Action = Schemas['OrderResponse']['allowedActions'][number];

export type AppOptions = { now?: () => Date; latencyMs?: number; failRate?: number; toss?: TossGateway; orderWaitMs?: number; frontendUrl?: string; onMail?: (mail: Mail) => void };

/** The backend's server.servlet.session.timeout: a session ends after 30 minutes without a request. */
const SESSION_IDLE_MS = 30 * 60_000;
/** A session ends 12 hours after its login, however busy it is. */
const SESSION_MAX_MS = 12 * 60 * 60_000;
const SESSION_COOKIE = 'SESSION';
const XSRF_COOKIE = 'XSRF-TOKEN';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE']);
const FREE_SHIPPING_FROM = 50_000;
/** Unpaid orders hold stock, so one shopper may keep only this many. The backend's commerce.orders.max-unpaid-orders. */
const MAX_UNPAID_ORDERS = 5;
const SHIPPING_FEE = 3_000;
/** BCrypt's limit, which the backend checks on top of the contract's 64 characters. */
const MAX_PASSWORD_BYTES = 72;
/** Cloudflare's public test keys: this site key always passes and gives this token. */
const TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
const TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const MANY_MAILS = '같은 네트워크에서 메일 요청이 많았습니다. 사람인지 확인한 뒤 다시 보내 주세요.';
const MANY_FAILED_LOGINS = '같은 네트워크에서 로그인 실패가 많았습니다. 사람인지 확인한 뒤 다시 로그인해 주세요.';
const LINK_INVALID = '링크가 만료되었거나 이미 사용되었습니다. 메일을 다시 받아 주세요.';
/** Toss statuses of a payment that was not approved. */
const NOT_APPROVED = new Set(['ABORTED', 'EXPIRED', 'CANCELED', 'PARTIAL_CANCELED']);
const SEOUL_OFFSET_MS = 9 * 3_600_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The backend's message for a value of the wrong type (GlobalExceptionHandler.INVALID_VALUE). */
const INVALID_VALUE = '올바른 값이 아닙니다.';

const ALLOWED_ACTIONS: Record<OrderStatus, Action[]> = {
  PENDING_PAYMENT: ['PAY', 'CANCEL'],
  PAID: ['CANCEL'],
  SHIPPED: [],
  DELIVERED: [],
  CANCELLED: [],
};
const STATUS_PHRASE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: '결제 대기 중인',
  PAID: '결제가 끝난',
  SHIPPED: '배송이 시작된',
  DELIVERED: '배송이 끝난',
  CANCELLED: '취소된',
};
const SORTS: Record<Schemas['ProductSort'], (a: Product, b: Product) => number> = {
  NEWEST: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  PRICE_ASC: (a, b) => a.price - b.price,
  PRICE_DESC: (a, b) => b.price - a.price,
};

const PAGING: Shape<NonNullable<operations['listOrders']['parameters']['query']>> = {
  page: { type: 'integer', label: '페이지 번호', optional: true, minimum: 0 },
  size: { type: 'integer', label: '페이지 크기', optional: true, minimum: 1, maximum: 60 },
};
const PRODUCT_QUERY: Shape<NonNullable<operations['listProducts']['parameters']['query']>> = {
  ...PAGING,
  category: { type: 'string', label: '카테고리', optional: true },
  q: { type: 'string', label: '검색어', optional: true, maxLength: 100 },
  sort: { type: 'enum', label: '정렬 기준', optional: true, values: Object.keys(SORTS) },
};
// The contract's pattern for text that must not be only spaces, tabs or line breaks. An empty value fails minLength instead.
const NOT_BLANK = /^(?![ \t\r\n]+$)[\s\S]*$/;
const notBlank = (object: string) => ({ regex: NOT_BLANK, message: `${object} 공백만으로 입력할 수 없습니다.` });
const ACCOUNT_EMAIL: Shape<Schemas['SignupEmailRequest'] & Schemas['PasswordResetEmailRequest']> = {
  email: { type: 'string', label: '이메일', email: true, maxLength: 254 },
  humanCheckToken: { type: 'string', label: '사람 확인', maxLength: 2048, optional: true },
};
const EMAIL_TOKEN: Shape<Schemas['EmailTokenRequest']> = {
  token: { type: 'string', label: '링크', maxLength: 100 },
};
const PASSWORD_RESET: Shape<Schemas['PasswordResetRequest']> = {
  ...EMAIL_TOKEN,
  password: { type: 'string', label: '비밀번호', minLength: 8, maxLength: 64 },
};
const SIGNUP: Shape<Schemas['SignupRequest']> = {
  ...PASSWORD_RESET,
  name: { type: 'string', label: '이름', minLength: 1, maxLength: 30, pattern: notBlank('이름을') },
};
const LOGIN: Shape<Schemas['LoginRequest']> = {
  email: { type: 'string', label: '이메일', email: true },
  password: { type: 'string', label: '비밀번호' },
  humanCheckToken: { type: 'string', label: '사람 확인', maxLength: 2048, optional: true },
};
const OAUTH_TOKEN: Shape<Schemas['OAuthTokenRequest']> = {
  code: { type: 'string', label: '로그인 코드', minLength: 1, maxLength: 200 },
  binding: BINDING,
};
const SET_CART_ITEM: Shape<Schemas['SetCartItemRequest']> = {
  quantity: { type: 'integer', label: '수량', minimum: 1 },
};
const SHIPPING_ADDRESS: Shape<Schemas['ShippingAddress']> = {
  recipient: { type: 'string', label: '받는 분', minLength: 1, maxLength: 30, pattern: notBlank('받는 분을') },
  phone: { type: 'string', label: '휴대폰 번호', pattern: { regex: /^01[0-9]-?[0-9]{3,4}-?[0-9]{4}$/, message: '휴대폰 번호 형식이 올바르지 않습니다. 예: 010-1234-5678' } },
  postalCode: { type: 'string', label: '우편번호', pattern: { regex: /^[0-9]{5}$/, message: '우편번호는 숫자 5자리입니다.' } },
  address1: { type: 'string', label: '주소', minLength: 1, maxLength: 100, pattern: notBlank('주소를') },
  address2: { type: 'string', label: '상세 주소', optional: true, maxLength: 100 },
  memo: { type: 'string', label: '배송 메모', optional: true, maxLength: 100 },
};
const EXPECTED_CART_ITEM: Shape<Schemas['ExpectedCartItem']> = {
  productId: { type: 'string', label: '상품 id', pattern: { regex: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, message: '상품 id 형식이 올바르지 않습니다.' } },
  quantity: { type: 'integer', label: '수량', minimum: 1 },
};
const CREATE_ORDER: Shape<Schemas['CreateOrderRequest']> = {
  shippingAddress: { type: 'object', label: '배송지', fields: SHIPPING_ADDRESS },
  expectedItems: { type: 'array', label: '확인한 장바구니', optional: true, maxItems: 100, items: { type: 'object', label: '장바구니 항목', fields: EXPECTED_CART_ITEM } },
};
const CONFIRM_PAYMENT: Shape<Schemas['ConfirmPaymentRequest']> = {
  paymentKey: { type: 'string', label: '결제 키', minLength: 1, maxLength: 200 },
  tossOrderId: { type: 'string', label: '토스 주문 번호', pattern: { regex: /^[A-Za-z0-9_-]{6,64}$/, message: '토스 주문 번호 형식이 올바르지 않습니다.' } },
  amount: { type: 'integer', label: '결제 금액', minimum: 0 },
};

class ApiError extends Error {
  readonly status: number;
  readonly code: Schemas['ErrorCode'];
  readonly errors: FieldError[] | undefined;
  readonly tossCode: string | undefined;
  /** Seconds, for a 429. */
  retryAfter: number | undefined;
  humanCheckSiteKey: string | undefined;
  constructor(status: number, code: Schemas['ErrorCode'], detail: string, errors?: FieldError[], tossCode?: string) {
    super(detail);
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.tossCode = tossCode;
  }
}

const invalid = (errors?: FieldError[]) => new ApiError(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.', errors);
const notFound = () => new ApiError(404, 'NOT_FOUND', '요청한 정보를 찾을 수 없습니다.');
const unsupported = (status: 405 | 415) => new ApiError(status, 'UNSUPPORTED_REQUEST', '지원하지 않는 요청입니다.');
const outOfStock = (p: Product) => new ApiError(409, 'OUT_OF_STOCK', `${p.name} 상품의 재고가 부족합니다. 남은 수량은 ${p.stockQuantity}개입니다.`);
const amountMismatch = () => new ApiError(422, 'PAYMENT_AMOUNT_MISMATCH', '결제 금액이 주문 금액과 다릅니다. 결제를 다시 시작해 주세요.');
const approvalUnknown = () => new ApiError(500, 'INTERNAL_ERROR', '결제 승인 결과를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
const refundUnknown = () =>
  new ApiError(500, 'INTERNAL_ERROR', '결제 취소(환불) 결과를 아직 확인하지 못했습니다. 환불이 확인되면 주문이 취소됩니다. 잠시 뒤 주문을 다시 확인해 주세요.');

function requirePayable(o: Order, at: Date) {
  if (!ALLOWED_ACTIONS[o.status].includes('PAY')) throw new ApiError(409, 'ORDER_NOT_PAYABLE', `${STATUS_PHRASE[o.status]} 주문은 결제할 수 없습니다.`);
  if (o.paymentDueAt.getTime() <= at.getTime()) throw new ApiError(409, 'ORDER_NOT_PAYABLE', '결제 기한이 지난 주문은 결제할 수 없습니다.');
}
const rejected = ({ code, message }: TossFailure) => new ApiError(409, 'PAYMENT_REJECTED', message, undefined, code);

type Req = { params: Record<string, string>; query: URLSearchParams; headers: IncomingHttpHeaders; body: string; now: Date; user: () => User };
/** cookies are Set-Cookie values; a reply without a body (202, 204) has body undefined. */
type Reply = { status: number; body: unknown; cookies?: string[] };
type Route = (r: Req) => Reply | Promise<Reply>;
const ok = (body: unknown): Reply => ({ status: 200, body });

function validated<T>(input: Record<string, unknown>, fields: Shape<T>, from: 'body' | 'query'): T {
  const errors: FieldErrors = [];
  const value = check(input, { type: 'object', label: '요청', fields }, '', errors);
  if (errors.unreadable && from === 'body') throw invalid();
  if (errors.length > 0) throw invalid(errors);
  return value as T;
}

function parseBody<T>(r: Req, fields: Shape<T>): T {
  if (!/^application\/json\s*(;|$)/i.test(r.headers['content-type'] ?? '')) throw unsupported(415);
  let json: unknown;
  try {
    json = JSON.parse(r.body);
  } catch {
    throw invalid();
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) throw invalid();
  return validated(json as Record<string, unknown>, fields, 'body');
}

function parseQuery<T>(r: Req, fields: Shape<T>): T {
  const input: Record<string, unknown> = {};
  for (const [name, rule] of Object.entries(fields) as [string, Rule][]) {
    const raw = r.query.get(name) || undefined;
    input[name] = rule.type === 'integer' && raw !== undefined && /^-?\d+$/.test(raw) ? Number(raw) : raw;
  }
  return validated(input, fields, 'query');
}

/** Like the backend: an id that is not a UUID is 400 VALIDATION_FAILED on that parameter, a well-formed unknown one 404. */
function pathId(r: Req, name: 'productId' | 'orderId'): string {
  const raw = r.params[name] ?? '';
  if (!UUID.test(raw)) throw invalid([{ field: name, message: INVALID_VALUE }]);
  return raw.toLowerCase();
}

function idempotencyKey(r: Req): string {
  const field = 'Idempotency-Key';
  const key = r.headers['idempotency-key'];
  if (typeof key !== 'string' || key === '') throw invalid([{ field, message: 'Idempotency-Key 헤더가 필요합니다.' }]);
  if (!UUID.test(key)) throw invalid([{ field, message: 'Idempotency-Key는 UUID 형식이어야 합니다.' }]);
  return key.toLowerCase();
}

const won = (amount: number): Money => ({ amount, currency: 'KRW' });
const iso = (date: Date) => new Date(date.getTime() + SEOUL_OFFSET_MS).toISOString().slice(0, 19) + '+09:00';
const stockStatus = (quantity: number): Schemas['StockStatus'] => (quantity >= 10 ? 'IN_STOCK' : quantity > 0 ? 'LOW_STOCK' : 'SOLD_OUT');

function totals(lines: { lineTotal: Money }[]) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal.amount, 0);
  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  return { subtotal: won(subtotal), shippingFee: won(shippingFee), total: won(subtotal + shippingFee) };
}

function pageOf<T, R>(items: T[], page: number, size: number, render: (item: T) => R) {
  const metadata: Schemas['PageMetadata'] = { size, number: page, totalElements: items.length, totalPages: Math.ceil(items.length / size) };
  return { content: items.slice(page * size, page * size + size).map(render), page: metadata };
}

const toUser = (u: User): Schemas['UserResponse'] => ({ id: u.id, email: u.email, name: u.name });

const toSummary = (p: Product): Schemas['ProductSummaryResponse'] => ({
  id: p.id,
  brand: p.brand,
  name: p.name,
  price: won(p.price),
  ...(p.listPrice !== null && { listPrice: won(p.listPrice), discountRate: Math.floor(((p.listPrice - p.price) * 100) / p.listPrice) }),
  thumbnail: p.images[0],
  stockStatus: stockStatus(p.stockQuantity),
  category: p.category,
});

const toDetail = (p: Product): Schemas['ProductDetailResponse'] => ({
  ...toSummary(p),
  description: p.description,
  images: p.images,
  stockQuantity: p.stockQuantity,
  maxPerOrder: p.maxPerOrder,
});

const toOrderLine = (l: OrderLine): Schemas['OrderLineResponse'] => ({ ...l, unitPrice: won(l.unitPrice), lineTotal: won(l.unitPrice * l.quantity) });
const orderNumber = (o: Order) => `${iso(o.createdAt).slice(0, 10).replaceAll('-', '')}-${String(o.number).padStart(6, '0')}`;
const orderTotal = (o: Order) => totals(o.lines.map(toOrderLine)).total;
/** Toss's orderName: at most 100 characters, like "베이직 캔버스 에코백 외 2건". */
const orderName = (o: Order) => [...`${o.lines[0].name}${o.lines.length > 1 ? ` 외 ${o.lines.length - 1}건` : ''}`].slice(0, 100).join('');

function toOrder(o: Order): Schemas['OrderResponse'] {
  const lines = o.lines.map(toOrderLine);
  return {
    id: o.id,
    orderNumber: orderNumber(o),
    status: o.status,
    createdAt: iso(o.createdAt),
    paymentDueAt: o.status === 'PENDING_PAYMENT' ? iso(o.paymentDueAt) : null,
    paidAt: o.paidAt && iso(o.paidAt),
    cancelledAt: o.cancelledAt && iso(o.cancelledAt),
    lines,
    ...totals(lines),
    shippingAddress: o.shippingAddress,
    payment: o.payment && { method: o.payment.method, approvedAt: iso(o.payment.approvedAt), receiptUrl: o.payment.receiptUrl },
    allowedActions: ALLOWED_ACTIONS[o.status],
  };
}

const toOrderSummary = (o: Order): Schemas['OrderSummaryResponse'] => ({
  id: o.id,
  orderNumber: orderNumber(o),
  status: o.status,
  createdAt: iso(o.createdAt),
  total: orderTotal(o),
  firstLineName: o.lines[0].name,
  lineCount: o.lines.length,
});

function send(res: ServerResponse, status: number, type: string, body: string | undefined, headers: Record<string, string | string[]> = {}) {
  if (body === undefined) return void res.writeHead(status, status === 204 ? headers : { 'content-length': 0, ...headers }).end();
  res.writeHead(status, { 'content-type': type, 'content-length': Buffer.byteLength(body), ...headers }).end(body);
}

const newToken = () => randomBytes(32).toString('base64url');
/** The CSRF cookie as CookieCsrfTokenRepository writes it: readable by scripts, so it is not HttpOnly. */
const xsrfCookie = (value: string) => `${XSRF_COOKIE}=${value}; Path=/; SameSite=Lax`;
const sessionCookie = (value: string) => `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax`;
const expired = (name: string) => `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${name === SESSION_COOKIE ? '; HttpOnly' : ''}; SameSite=Lax`;

async function readBody(req: IncomingMessage): Promise<string> {
  req.setEncoding('utf8');
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

export function createApp(options: AppOptions = {}) {
  const { now = () => new Date(), latencyMs = 0, failRate = 0, orderWaitMs = 10_000 } = options;
  const toss = options.toss ?? createFakeToss(now);
  const db = seed();
  const products = new Map(db.products.map((p) => [p.id, p]));
  const sessions = new Map<string, { user: User; startedAt: number; lastAccessedAt: number }>();
  const emails = createAccountEmails(options.frontendUrl ?? 'http://localhost:3000', options.onMail);
  // The backend's bucket4j.methods, each counted per email.
  const signupEmailLimit = createRateLimit(3, 10 * 60_000);
  const passwordResetEmailLimit = createRateLimit(3, 10 * 60_000);
  const loginLimit = createRateLimit(10, 10 * 60_000);
  const signupIpLimit = createRateLimit(20, 60 * 60_000);
  const passwordResetIpLimit = createRateLimit(20, 60 * 60_000);
  const loginFailureIpLimit = createFailureLimit(20, 10 * 60_000);
  const carts = new Map<string, Map<string, number>>();
  const idempotencyKeys = new Map<string, { fingerprint: string; order: Order }>();
  const customerKeys = new Map<string, string>();
  const busyOrders = new Set<string>();
  /** The order each paymentKey was first confirmed for. */
  const paymentOrders = new Map<string, string>();

  /** Runs one state change on an order at a time, like the backend's order lease: a request that waited too long gets 409. */
  async function locked<T>(order: Order, task: () => Promise<T>): Promise<T> {
    const giveUpAt = performance.now() + orderWaitMs;
    while (busyOrders.has(order.id)) {
      if (performance.now() >= giveUpAt) throw new ApiError(409, 'CONFLICT', '다른 요청이 이 주문을 처리하고 있습니다. 잠시 뒤 다시 시도해 주세요.');
      await sleep(50);
    }
    busyOrders.add(order.id);
    try {
      return await task();
    } finally {
      busyOrders.delete(order.id);
    }
  }

  /** Toss's customerKey: fixed per user and unguessable. */
  function customerKeyOf(user: User): string {
    const key = customerKeys.get(user.id) ?? newId();
    customerKeys.set(user.id, key);
    return key;
  }

  /** One record per (user, key) across createOrder and confirmPayment, like the backend's idempotency_record table. */
  function replay(key: string, fingerprint: string): Order | undefined {
    const previous = idempotencyKeys.get(key);
    if (previous && previous.fingerprint !== fingerprint) throw new ApiError(422, 'IDEMPOTENCY_KEY_REUSED', '이 요청은 이미 다른 내용으로 처리되었습니다. 새로 고친 뒤 다시 시도해 주세요.');
    return previous?.order;
  }

  function cartOf(user: User): Map<string, number> {
    const cart = carts.get(user.id) ?? new Map<string, number>();
    carts.set(user.id, cart);
    return cart;
  }

  function toCart(cart: Map<string, number>): Schemas['CartResponse'] {
    const items = [...cart].map(([productId, quantity]): Schemas['CartItemResponse'] => {
      const p = products.get(productId)!;
      return {
        productId,
        name: p.name,
        thumbnail: p.images[0],
        unitPrice: won(p.price),
        quantity,
        lineTotal: won(p.price * quantity),
        stockStatus: stockStatus(p.stockQuantity),
        maxPerOrder: p.maxPerOrder,
        maxQuantity: Math.min(p.stockQuantity, p.maxPerOrder),
      };
    });
    return { items, itemCount: items.reduce((sum, item) => sum + item.quantity, 0), ...totals(items), freeShippingThreshold: won(FREE_SHIPPING_FROM) };
  }

  /**
   * What the backend's login does: the session the browser had, if any, is dropped and a new one with a new id holds
   * the user (no session fixation), and the CSRF token changes. The body is the user; the session travels in cookies.
   */
  function logIn(r: Req, user: User, status = 200): Reply {
    const previous = cookie(r.headers, SESSION_COOKIE);
    if (previous !== undefined) sessions.delete(previous);
    const id = newToken();
    sessions.set(id, { user, startedAt: r.now.getTime(), lastAccessedAt: r.now.getTime() });
    const body: Schemas['AuthResponse'] = { user: toUser(user) };
    return { status, body, cookies: [sessionCookie(id), xsrfCookie(newToken())] };
  }

  const oauth = createOAuth(db.users);

  const findUser = (email: string) => db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());

  function limit(take: ReturnType<typeof createRateLimit>, email: string, at: Date) {
    const wait = take(email.toLowerCase(), at);
    if (wait === 0) return;
    const error = new ApiError(429, 'TOO_MANY_REQUESTS', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
    error.retryAfter = wait;
    throw error;
  }

  /** The visitor's IP, or '' without X-Forwarded-For (local), and then nothing is counted per IP. */
  const visitorIp = (r: Req) => String(r.headers['x-forwarded-for'] ?? '').split(',')[0]!.trim();

  /** Many people can share an IP, so over the limit a human check lets a request through. */
  function limitPerIp(wait: (ip: string, at: Date) => number, r: Req, humanCheckToken: string | undefined, detail: string) {
    const ip = visitorIp(r);
    if (ip === '' || humanCheckToken === TURNSTILE_TOKEN) return;
    const seconds = wait(ip, r.now);
    if (seconds === 0) return;
    const error = new ApiError(429, 'HUMAN_CHECK_REQUIRED', detail);
    error.retryAfter = seconds;
    error.humanCheckSiteKey = TURNSTILE_SITE_KEY;
    throw error;
  }

  /** Checked before the token is used, so the same link works again with a shorter password. */
  function checkPasswordBytes(password: string) {
    if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
      throw invalid([{ field: 'password', message: '비밀번호가 너무 깁니다. 한글은 24자까지 쓸 수 있습니다.' }]);
    }
  }

  function ownOrder(user: User, id: string): Order {
    const order = db.orders.find((o) => o.id === id && o.userId === user.id);
    if (!order) throw notFound();
    return order;
  }

  function cancel(order: Order, at: Date) {
    if (order.status === 'CANCELLED') return;
    if (!ALLOWED_ACTIONS[order.status].includes('CANCEL')) throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', `${STATUS_PHRASE[order.status]} 주문은 취소할 수 없습니다.`);
    for (const line of order.lines) products.get(line.productId)!.stockQuantity += line.quantity;
    order.status = 'CANCELLED';
    order.cancelledAt = at;
  }

  /** Skips an order that another request holds: its payment may be going through right now. */
  function expireOverdueOrders(at: Date) {
    for (const order of db.orders) {
      if (!busyOrders.has(order.id) && order.status === 'PENDING_PAYMENT' && order.paymentDueAt.getTime() <= at.getTime()) cancel(order, order.paymentDueAt);
    }
  }

  async function refund(order: Order) {
    if (order.status !== 'PAID' || !order.payment?.paymentKey) return;
    const result = await toss.cancel(order.payment.paymentKey, '구매자 요청 취소').catch(() => {
      throw refundUnknown();
    });
    if (!result.ok) {
      throw new ApiError(500, 'INTERNAL_ERROR', '결제를 취소(환불)하지 못했습니다. 주문은 결제 완료 상태 그대로입니다. 잠시 뒤 다시 시도해 주세요.');
    }
  }

  const routes: Record<string, Route> = {
    // 202 whoever the email belongs to: only the mail says whether it is registered.
    'POST /auth/signup/email': (r) => {
      const { email, humanCheckToken } = parseBody(r, ACCOUNT_EMAIL);
      limitPerIp(signupIpLimit, r, humanCheckToken, MANY_MAILS);
      limit(signupEmailLimit, email, r.now);
      emails.sendSignup(email, findUser(email), r.now);
      return { status: 202, body: undefined };
    },

    'POST /auth/signup/token': (r) => {
      const email = emails.peek('signup', parseBody(r, EMAIL_TOKEN).token, r.now);
      if (email === undefined) throw new ApiError(400, 'SIGNUP_TOKEN_INVALID', LINK_INVALID);
      const body: Schemas['EmailTokenResponse'] = { email };
      return ok(body);
    },

    'POST /auth/signup': (r) => {
      const body = parseBody(r, SIGNUP);
      checkPasswordBytes(body.password);
      const email = emails.redeem('signup', body.token, r.now);
      if (email === undefined) throw new ApiError(400, 'SIGNUP_TOKEN_INVALID', LINK_INVALID);
      if (findUser(email)) throw new ApiError(409, 'EMAIL_TAKEN', '이미 가입한 이메일입니다.');
      const user: User = { id: newId(), email, name: body.name, passwordHash: hashPassword(body.password) };
      db.users.push(user);
      return logIn(r, user, 201);
    },

    'POST /auth/login': (r) => {
      const body = parseBody(r, LOGIN);
      limit(loginLimit, body.email, r.now);
      limitPerIp(loginFailureIpLimit.wait, r, body.humanCheckToken, MANY_FAILED_LOGINS);
      const user = findUser(body.email);
      if (!user || user.passwordHash !== hashPassword(body.password)) {
        if (body.humanCheckToken !== TURNSTILE_TOKEN) loginFailureIpLimit.count(visitorIp(r), r.now);
        throw new ApiError(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호가 맞지 않습니다.');
      }
      return logIn(r, user);
    },

    'POST /auth/password-reset/email': (r) => {
      const { email, humanCheckToken } = parseBody(r, ACCOUNT_EMAIL);
      limitPerIp(passwordResetIpLimit, r, humanCheckToken, MANY_MAILS);
      limit(passwordResetEmailLimit, email, r.now);
      emails.sendPasswordReset(email, findUser(email), r.now);
      return { status: 202, body: undefined };
    },

    'POST /auth/password-reset/token': (r) => {
      const email = emails.peek('password-reset', parseBody(r, EMAIL_TOKEN).token, r.now);
      if (email === undefined) throw new ApiError(400, 'PASSWORD_RESET_TOKEN_INVALID', LINK_INVALID);
      const body: Schemas['EmailTokenResponse'] = { email };
      return ok(body);
    },

    // Ends every session of the user and starts none.
    'POST /auth/password-reset': (r) => {
      const body = parseBody(r, PASSWORD_RESET);
      checkPasswordBytes(body.password);
      const email = emails.redeem('password-reset', body.token, r.now);
      const user = email === undefined ? undefined : findUser(email);
      if (!user || user.passwordHash === null) throw new ApiError(400, 'PASSWORD_RESET_TOKEN_INVALID', LINK_INVALID);
      user.passwordHash = hashPassword(body.password);
      for (const [id, session] of sessions) if (session.user === user) sessions.delete(id);
      return { status: 204, body: undefined };
    },

    'POST /auth/oauth/token': (r) => {
      const user = oauth.exchange(parseBody(r, OAUTH_TOKEN), r.now);
      if (!user) throw new ApiError(400, 'OAUTH_CODE_INVALID', '로그인 코드가 올바르지 않거나 만료되었습니다. 다시 로그인해 주세요.');
      return logIn(r, user);
    },

    // Idempotent: no session, or one already ended, is also 204.
    'POST /auth/logout': (r) => {
      const id = cookie(r.headers, SESSION_COOKIE);
      if (id !== undefined) sessions.delete(id);
      return { status: 204, body: undefined, cookies: [expired(SESSION_COOKIE), expired(XSRF_COOKIE)] };
    },

    'GET /me': (r) => ok(toUser(r.user())),

    'GET /categories': () => ok(db.categories),

    'GET /products': (r) => {
      const { page = 0, size = 20, sort = 'NEWEST', category, q } = parseQuery(r, PRODUCT_QUERY);
      const term = q?.trim().toLowerCase();
      const matches = db.products
        .filter((p) => (!category || p.category.slug === category) && (!term || p.name.toLowerCase().includes(term)))
        .sort((a, b) => SORTS[sort](a, b) || byIdDesc(a, b));
      return ok(pageOf(matches, page, size, toSummary));
    },

    'GET /products/:productId': (r) => {
      const product = products.get(pathId(r, 'productId'));
      if (!product) throw notFound();
      return ok(toDetail(product));
    },

    'GET /cart': (r) => ok(toCart(cartOf(r.user()))),

    'PUT /cart/items/:productId': (r) => {
      const me = r.user();
      const productId = pathId(r, 'productId');
      const { quantity } = parseBody(r, SET_CART_ITEM);
      const product = products.get(productId);
      if (!product) throw notFound();
      if (quantity > product.maxPerOrder) throw invalid([{ field: 'quantity', message: `한 번에 최대 ${product.maxPerOrder}개까지 담을 수 있습니다.` }]);
      if (quantity > product.stockQuantity) throw outOfStock(product);
      return ok(toCart(cartOf(me).set(productId, quantity)));
    },

    'DELETE /cart/items': (r) => {
      const raw = r.query.getAll('productId');
      if (raw.length === 0 || raw.length > 100) throw invalid([{ field: 'productId', message: '지울 상품을 1개에서 100개까지 골라 주세요.' }]);
      if (raw.some((id) => !UUID.test(id))) throw invalid([{ field: 'productId', message: INVALID_VALUE }]);
      const ids = raw.map((id) => id.toLowerCase());
      const cart = cartOf(r.user());
      for (const id of ids) cart.delete(id);
      return ok(toCart(cart));
    },

    'DELETE /cart/items/:productId': (r) => {
      const cart = cartOf(r.user());
      cart.delete(pathId(r, 'productId'));
      return ok(toCart(cart));
    },

    'GET /orders': (r) => {
      const me = r.user();
      const { page = 0, size = 20 } = parseQuery(r, PAGING);
      const mine = db.orders
        .filter((o) => o.userId === me.id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || byIdDesc(a, b));
      return ok(pageOf(mine, page, size, toOrderSummary));
    },

    'POST /orders': (r) => {
      const me = r.user();
      const key = `${me.id}:${idempotencyKey(r)}`;
      const body = parseBody(r, CREATE_ORDER);
      const fingerprint = JSON.stringify({ operation: 'CREATE_ORDER', body });
      const previous = replay(key, fingerprint);
      if (previous) return ok(toOrder(previous));

      const cart = cartOf(me);
      const wanted = [...cart].map(([productId, quantity]) => ({ product: products.get(productId)!, quantity }));
      const [first, ...rest] = wanted;
      if (!first) throw new ApiError(409, 'CART_EMPTY', '장바구니가 비어 있습니다.');
      // Like the backend: the cart the shopper reviewed must be the cart now, line order aside.
      const expected = body.expectedItems;
      const reviewed = new Map(expected?.map(({ productId, quantity }) => [productId, quantity]));
      if (expected && (reviewed.size !== expected.length || reviewed.size !== cart.size || [...cart].some(([id, quantity]) => reviewed.get(id) !== quantity))) {
        throw new ApiError(409, 'CART_CHANGED', '주문서를 연 뒤 장바구니가 바뀌었습니다. 바뀐 내용을 확인하고 다시 주문해 주세요.');
      }
      const unpaid = db.orders.filter((o) => o.userId === me.id && o.status === 'PENDING_PAYMENT').length;
      if (unpaid >= MAX_UNPAID_ORDERS) {
        throw new ApiError(409, 'CONFLICT', `결제하지 않은 주문이 ${MAX_UNPAID_ORDERS}건 있습니다. 주문 내역에서 결제하거나 취소한 뒤 다시 주문해 주세요.`);
      }
      const short = wanted.find((w) => w.quantity > w.product.stockQuantity);
      if (short) throw outOfStock(short.product);

      for (const w of wanted) w.product.stockQuantity -= w.quantity;
      const snapshot = ({ product: p, quantity }: (typeof wanted)[number]): OrderLine => ({ productId: p.id, name: p.name, thumbnail: p.images[0], unitPrice: p.price, quantity });
      const number = Math.max(0, ...db.orders.map((o) => o.number)) + 1;
      const order: Order = {
        id: newId(),
        number,
        tossOrderId: `${iso(r.now).slice(0, 10).replaceAll('-', '')}-${String(number).padStart(6, '0')}-${randomBytes(6).toString('base64url')}`,
        userId: me.id,
        status: 'PENDING_PAYMENT',
        createdAt: r.now,
        paymentDueAt: new Date(r.now.getTime() + PAYMENT_WINDOW_MS),
        paidAt: null,
        cancelledAt: null,
        payment: null,
        lines: [snapshot(first), ...rest.map(snapshot)],
        shippingAddress: body.shippingAddress,
      };
      db.orders.push(order);
      cart.clear();
      idempotencyKeys.set(key, { fingerprint, order });
      return { status: 201, body: toOrder(order) };
    },

    'GET /orders/:orderId': (r) => ok(toOrder(ownOrder(r.user(), pathId(r, 'orderId')))),

    'POST /orders/:orderId/payment/checkout': (r) => {
      const me = r.user();
      const order = ownOrder(me, pathId(r, 'orderId'));
      requirePayable(order, r.now);
      const checkout: Schemas['PaymentCheckoutResponse'] = {
        clientKey: toss.clientKey,
        customerKey: customerKeyOf(me),
        tossOrderId: order.tossOrderId,
        orderName: orderName(order),
        amount: orderTotal(order),
        customerName: me.name,
        customerEmail: me.email,
        paymentDueAt: iso(order.paymentDueAt),
      };
      return ok(checkout);
    },

    'POST /orders/:orderId/payment/confirm': (r) => {
      const me = r.user();
      const orderId = pathId(r, 'orderId');
      const key = `${me.id}:${idempotencyKey(r)}`;
      const body = parseBody(r, CONFIRM_PAYMENT);
      const order = ownOrder(me, orderId);
      const fingerprint = JSON.stringify({ operation: 'CONFIRM_PAYMENT', orderId, body });
      return locked(order, async () => {
        if (replay(key, fingerprint)) return ok(toOrder(order));
        if (order.status === 'PAID' && order.payment?.paymentKey === body.paymentKey) return ok(toOrder(order));
        requirePayable(order, now());
        if (body.tossOrderId !== order.tossOrderId || body.amount !== orderTotal(order).amount) throw amountMismatch();
        if ((paymentOrders.get(body.paymentKey) ?? order.id) !== order.id) throw amountMismatch();
        paymentOrders.set(body.paymentKey, order.id);
        const result = await toss.confirm({ paymentKey: body.paymentKey, orderId: body.tossOrderId, amount: body.amount }).catch(() => {
          throw approvalUnknown();
        });
        if (!result.ok) throw rejected(result.error);
        const approval = result.value;
        if (approval.status === 'WAITING_FOR_DEPOSIT') {
          // Only a confirmed cancel is a rejection: otherwise the buyer may still deposit money.
          const cancelled = await toss.cancel(body.paymentKey, '지원하지 않는 결제수단').catch(() => undefined);
          if (!cancelled?.ok) throw approvalUnknown();
          throw rejected({ code: approval.status, message: '지원하지 않는 결제수단입니다. 다른 결제수단으로 다시 결제해 주세요.' });
        }
        if (NOT_APPROVED.has(approval.status)) throw rejected({ code: approval.status, message: '결제가 승인되지 않았습니다. 다시 결제해 주세요.' });
        if (approval.status !== 'DONE') throw approvalUnknown();
        order.status = 'PAID';
        order.paidAt = now();
        order.payment = { paymentKey: body.paymentKey, method: approval.method, approvedAt: approval.approvedAt, receiptUrl: approval.receiptUrl };
        idempotencyKeys.set(key, { fingerprint, order });
        return ok(toOrder(order));
      });
    },

    'POST /orders/:orderId/cancel': (r) => {
      const order = ownOrder(r.user(), pathId(r, 'orderId'));
      return locked(order, async () => {
        if (ALLOWED_ACTIONS[order.status].includes('CANCEL')) await refund(order);
        cancel(order, r.now);
        return ok(toOrder(order));
      });
    },
  };

  const table = Object.entries(routes).map(([key, handle]) => {
    const [method, path = ''] = key.split(' ');
    return { method, pattern: new RegExp(`^/api/v1${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handle };
  });

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let issuedXsrf: string | undefined;
    try {
      const body = await readBody(req);
      if (!url.pathname.startsWith('/api/v1/')) {
        const mail = req.method === 'GET' && url.pathname === '/view/latest.txt' ? emails.latestText(url) : undefined;
        if (mail !== undefined) return send(res, 200, 'text/plain; charset=utf-8', mail);
        const page = oauth.browser(req.method, url, req.headers, body, now());
        if (!page) throw notFound();
        return send(res, page.status, page.headers['content-type'] ?? 'text/plain', page.body, page.headers);
      }

      // Every API answer to a browser without a CSRF cookie gives it one, as csrf.spa() does, so a GET is enough to get a token.
      if (cookie(req.headers, XSRF_COOKIE) === undefined) issuedXsrf = xsrfCookie(newToken());
      if (latencyMs > 0) await new Promise((resolve) => setTimeout(resolve, latencyMs));
      if (Math.random() < failRate) throw new ApiError(500, 'INTERNAL_ERROR', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      // Double submit, checked before anything else like Spring's CsrfFilter: login and signup need it too.
      const xsrf = cookie(req.headers, XSRF_COOKIE);
      if (!SAFE_METHODS.has(req.method ?? 'GET') && (!xsrf || req.headers['x-xsrf-token'] !== xsrf)) {
        throw new ApiError(403, 'FORBIDDEN', '요청을 확인할 수 없습니다. 새로 고친 뒤 다시 시도해 주세요.');
      }

      const at = now();
      expireOverdueOrders(at);
      const user = () => {
        const id = cookie(req.headers, SESSION_COOKIE);
        const session = id === undefined ? undefined : sessions.get(id);
        if (!session || at.getTime() - session.lastAccessedAt >= SESSION_IDLE_MS || at.getTime() - session.startedAt >= SESSION_MAX_MS) throw new ApiError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
        session.lastAccessedAt = at.getTime();
        return session.user;
      };
      const matches = table.filter((route) => route.pattern.test(url.pathname));
      const route = matches.find((candidate) => candidate.method === req.method);
      if (!route) {
        // Like the backend, only someone logged in learns whether the path exists.
        user();
        throw matches.length > 0 ? unsupported(405) : notFound();
      }
      const params = route.pattern.exec(url.pathname)?.groups ?? {};
      const reply = await route.handle({ params, query: url.searchParams, headers: req.headers, body, now: at, user });
      const cookies = [...(issuedXsrf && !reply.cookies?.some((c) => c.startsWith(`${XSRF_COOKIE}=`)) ? [issuedXsrf] : []), ...(reply.cookies ?? [])];
      return send(res, reply.status, 'application/json', JSON.stringify(reply.body), cookies.length > 0 ? { 'set-cookie': cookies } : {});
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error);
      const e = error instanceof ApiError ? error : new ApiError(500, 'INTERNAL_ERROR', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      const problem: Schemas['Problem'] = {
        type: 'about:blank',
        title: STATUS_CODES[e.status] ?? 'Error',
        status: e.status,
        detail: e.message,
        instance: url.pathname,
        code: e.code,
        ...(e.tossCode && { tossCode: e.tossCode }),
        ...(e.humanCheckSiteKey && { humanCheckSiteKey: e.humanCheckSiteKey }),
        ...(e.errors && { errors: e.errors }),
      };
      send(res, e.status, 'application/problem+json', JSON.stringify(problem), {
        ...(issuedXsrf && { 'set-cookie': [issuedXsrf] }),
        ...(e.retryAfter && { 'retry-after': String(e.retryAfter) }),
      });
    }
  }

  return (req: IncomingMessage, res: ServerResponse): void => void handle(req, res);
}
