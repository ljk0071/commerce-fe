import type { ApiError, ErrorCode } from "@/lib/api/errors";

/** What a Server Action form returns to its client. Field keys are the input names. */
export type FormState =
  | { status: "idle" }
  | { status: "success"; message: string; values?: Record<string, string> }
  | {
      status: "error";
      code: ErrorCode;
      message: string;
      fieldErrors: Record<string, string>;
      values: Record<string, string>;
      /** With HUMAN_CHECK_REQUIRED: the form shows the check, and goes through once it is passed. */
      humanCheckSiteKey?: string;
    };

export const IDLE: FormState = { status: "idle" };

/** A failure caught before calling the backend, such as a tampered hidden field. */
export function invalid(message: string): FormState {
  return { status: "error", code: "VALIDATION_FAILED", message, fieldErrors: {}, values: {} };
}

/** Maps an ApiError to form state. A field path like "shippingAddress.phone" maps to the input named "phone". */
export function failure(error: ApiError, values: Record<string, string> = {}): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const { field, message } of error.fieldErrors) {
    const name = field.split(".").at(-1) ?? field;
    fieldErrors[name] ??= message;
  }
  return { status: "error", code: error.code, message: error.message, fieldErrors, values, humanCheckSiteKey: error.humanCheckSiteKey };
}

export function readFields<K extends string>(formData: FormData, names: readonly K[]): Record<K, string> {
  const fields = {} as Record<K, string>;
  for (const name of names) {
    const value = formData.get(name);
    fields[name] = typeof value === "string" ? value : "";
  }
  return fields;
}
