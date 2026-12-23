import type { Money } from "@/lib/api/types";

const won = new Intl.NumberFormat("ko-KR");
/**
 * Numbers only. How a Korean date reads ("오전" or "AM") differs between ICU versions, so the server and a browser
 * could write different text, and React then draws the page again and loses a click made meanwhile.
 */
const seoulParts = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Seoul",
});

export function formatPrice(money: Money): string {
  return `${won.format(money.amount)}원`;
}

export function formatCount(count: number): string {
  return won.format(count);
}

/** Seoul time, such as "2026. 12. 24. 오전 3:20". */
export function formatDateTime(iso: string): string {
  const { year, month, day, hour, minute } = Object.fromEntries(seoulParts.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]));
  const hours = Number(hour);
  return `${year}. ${month}. ${day}. ${hours < 12 ? "오전" : "오후"} ${hours % 12 || 12}:${minute}`;
}
