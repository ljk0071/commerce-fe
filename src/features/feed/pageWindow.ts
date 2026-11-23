export type PageSlot = number | "gap";

/** Page numbers to link: the first, the last, and two on each side of the current page. A gap stands for two or more hidden pages. */
export function pageWindow(current: number, totalPages: number): PageSlot[] {
  const pages = new Set([1, totalPages]);
  for (let page = current - 2; page <= current + 2; page++) {
    if (page >= 1 && page <= totalPages) pages.add(page);
  }
  const sorted = [...pages].filter((page) => page >= 1).sort((a, b) => a - b);
  const slots: PageSlot[] = [];
  for (const page of sorted) {
    const previous = slots.at(-1);
    if (typeof previous === "number" && page - previous === 2) slots.push(previous + 1);
    if (typeof previous === "number" && page - previous > 2) slots.push("gap");
    slots.push(page);
  }
  return slots;
}
