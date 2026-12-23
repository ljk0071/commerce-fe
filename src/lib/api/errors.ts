import type { components } from "./schema";

export type ErrorCode = components["schemas"]["ErrorCode"];
export type FieldError = components["schemas"]["FieldError"];

const FALLBACK_DETAIL: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "입력한 내용을 다시 확인해 주세요.",
  UNAUTHORIZED: "로그인이 필요합니다.",
  FORBIDDEN: "요청을 확인할 수 없습니다. 새로 고친 뒤 다시 시도해 주세요.",
  NOT_FOUND: "요청한 정보를 찾을 수 없습니다.",
  CONFLICT: "다른 곳에서 먼저 변경되었습니다. 새로 고친 뒤 다시 시도해 주세요.",
  UNSUPPORTED_REQUEST: "지원하지 않는 요청입니다.",
  INVALID_CREDENTIALS: "이메일 또는 비밀번호가 맞지 않습니다.",
  EMAIL_TAKEN: "이미 가입한 이메일입니다.",
  SIGNUP_TOKEN_INVALID: "링크가 만료되었거나 이미 사용되었습니다. 메일을 다시 받아 주세요.",
  PASSWORD_RESET_TOKEN_INVALID: "링크가 만료되었거나 이미 사용되었습니다. 메일을 다시 받아 주세요.",
  OUT_OF_STOCK: "재고가 부족합니다.",
  CART_EMPTY: "장바구니가 비어 있습니다.",
  CART_CHANGED: "주문서를 연 뒤 장바구니가 바뀌었습니다. 바뀐 내용을 확인하고 다시 주문해 주세요.",
  ORDER_NOT_PAYABLE: "결제할 수 없는 주문입니다.",
  PAYMENT_AMOUNT_MISMATCH: "결제 금액이 주문 금액과 다릅니다. 결제를 다시 시작해 주세요.",
  PAYMENT_REJECTED: "결제가 승인되지 않았습니다.",
  ORDER_NOT_CANCELLABLE: "취소할 수 없는 주문입니다.",
  IDEMPOTENCY_KEY_REUSED: "같은 요청을 다른 내용으로 다시 보냈습니다. 페이지를 새로 고쳐 주세요.",
  OAUTH_CODE_INVALID: "로그인 코드가 올바르지 않거나 만료되었습니다. 다시 로그인해 주세요.",
  TOO_MANY_REQUESTS: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  HUMAN_CHECK_REQUIRED: "같은 네트워크에서 메일 요청이 많았습니다. 사람인지 확인한 뒤 다시 보내 주세요.",
  INTERNAL_ERROR: "서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.",
};

const ERROR_CODES: ReadonlySet<string> = new Set(Object.keys(FALLBACK_DETAIL));

/** A backend failure parsed from an RFC 9457 Problem body, or synthesized when the body is not one. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly fieldErrors: readonly FieldError[];
  /** The Toss Payments error code of a PAYMENT_REJECTED, such as REJECT_CARD_PAYMENT. */
  readonly tossCode: string | undefined;
  /** The key to draw the Turnstile widget of a HUMAN_CHECK_REQUIRED with. */
  readonly humanCheckSiteKey: string | undefined;

  constructor(status: number, code: ErrorCode, detail: string, fieldErrors: readonly FieldError[] = [], extra: { tossCode?: string; humanCheckSiteKey?: string } = {}) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.tossCode = extra.tossCode;
    this.humanCheckSiteKey = extra.humanCheckSiteKey;
  }
}

/** The backend's default code for each status (BACKEND_GUIDE, 오류 응답). */
function codeForStatus(status: number): ErrorCode {
  if (status === 400) return "VALIDATION_FAILED";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 405 || status === 406 || status === 415) return "UNSUPPORTED_REQUEST";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "TOO_MANY_REQUESTS";
  return "INTERNAL_ERROR";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) && typeof item.field === "string" && typeof item.message === "string"
      ? [{ field: item.field, message: item.message }]
      : [],
  );
}

export function parseProblem(status: number, body: unknown): ApiError {
  const code =
    isRecord(body) && typeof body.code === "string" && ERROR_CODES.has(body.code)
      ? (body.code as ErrorCode)
      : codeForStatus(status);
  const detail =
    isRecord(body) && typeof body.detail === "string" && body.detail.trim() !== ""
      ? body.detail
      : FALLBACK_DETAIL[code];
  const text = (name: string) => (isRecord(body) && typeof body[name] === "string" && body[name] !== "" ? body[name] : undefined);
  return new ApiError(status, code, detail, isRecord(body) ? parseFieldErrors(body.errors) : [], {
    tossCode: text("tossCode"),
    humanCheckSiteKey: text("humanCheckSiteKey"),
  });
}

export function unreachableBackend(): ApiError {
  return new ApiError(503, "INTERNAL_ERROR", "서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}
