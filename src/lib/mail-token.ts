/** The token of a mailed link from its query. Undefined without one, or with one longer than the contract allows. */
export function mailToken(raw: string | string[] | undefined): string | undefined {
  return typeof raw === "string" && raw !== "" && raw.length <= 100 ? raw : undefined;
}
