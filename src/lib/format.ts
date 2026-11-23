import type { Money } from "@/lib/api/types";

const won = new Intl.NumberFormat("ko-KR");
const dateTime = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

export function formatPrice(money: Money): string {
  return `${won.format(money.amount)}원`;
}

export function formatCount(count: number): string {
  return won.format(count);
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}
