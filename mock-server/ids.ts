// Ids are UUIDv7 strings, as the contract says. Seeded rows use the backend's seed rule (R__local_seed.sql,
// scripts/generate-local-seed.mjs): 01a05a43-fc00-7000-8{kind}00-{number, 12 digits}. 01a05a43-fc00 is
// 2026-09-01T00:00:00Z, and a larger number gives a larger UUID, so "id DESC" breaks ties as before.
import { randomBytes } from 'node:crypto';

const seedId = (kind: number, n: number) => `01a05a43-fc00-7000-8${kind}00-${String(n).padStart(12, '0')}`;

export const categoryId = (n: number) => seedId(1, n);
export const productId = (n: number) => seedId(2, n);
export const userId = (n: number) => seedId(3, n);
/** The backend seeds no orders; the mock's past orders for the demo user use kind 4. */
export const orderId = (n: number) => seedId(4, n);

let last = 0;
let counter = 0;

/** A UUIDv7 for a row the mock creates now. Ids made in the same millisecond still increase. */
export function newId(): string {
  const now = Date.now();
  counter = now === last ? counter + 1 : 0;
  last = now;
  const bytes = randomBytes(16);
  bytes.writeUIntBE(now, 0, 6);
  bytes[6] = 0x70 | ((counter >> 8) & 0x0f);
  bytes[7] = counter & 0xff;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** UUIDs written in lowercase hex compare like their bytes, which is what PostgreSQL's uuid order does. */
export const byIdDesc = (a: { id: string }, b: { id: string }) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
