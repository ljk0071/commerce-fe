const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parses an id from a route param or form field. Ids are UUID strings (the backend makes them UUIDv7, but a client
 * reads nothing from them), so any well-formed UUID is accepted and lowercased; anything else is null, and the page
 * shows "not found" without asking the backend.
 */
export function parseId(raw: unknown): string | null {
  return typeof raw === "string" && UUID.test(raw) ? raw.toLowerCase() : null;
}

/** Parses a positive integer, such as a quantity, from a form field. */
export function parseCount(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^[1-9][0-9]{0,15}$/.test(raw)) return null;
  const count = Number(raw);
  return Number.isSafeInteger(count) ? count : null;
}
