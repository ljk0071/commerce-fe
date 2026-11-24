/** A v4 UUID. crypto.randomUUID needs a secure context, so plain-http LAN testing falls back to getRandomValues. */
export function uuidV4(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return format(crypto.getRandomValues(new Uint8Array(16)), 0x40);
}

/** The name-based v5 UUID of RFC 9562: the same namespace and name always give the same UUID. */
export async function uuidV5(name: string, namespace: string): Promise<string> {
  const nsBytes = Uint8Array.from(namespace.replaceAll("-", "").match(/../g)!, (pair) => parseInt(pair, 16));
  const data = new Uint8Array([...nsBytes, ...new TextEncoder().encode(name)]);
  return format(new Uint8Array(await crypto.subtle.digest("SHA-1", data), 0, 16), 0x50);
}

function format(bytes: Uint8Array, version: number): string {
  bytes[6] = (bytes[6]! & 0x0f) | version;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
