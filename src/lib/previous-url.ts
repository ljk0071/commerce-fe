/**
 * The page the shopper was on before this one, inside this tab's session of the app. A link back to the product
 * list uses it to go back in history instead of opening the list afresh, so the list returns where they left it.
 */
let current: string | null = null;
let previous: string | null = null;

export function recordUrl(url: string) {
  if (url === current) return;
  previous = current;
  current = url;
}

/**
 * True when the page before this one is the product list that href opens: the list on "/" with the same
 * category and no search. Its sort and page number may differ; going back returns to those, which is where the
 * shopper was. A search result is not the same list, so a crumb opens the category afresh.
 */
export function cameFromList(href: string): boolean {
  if (previous === null || typeof window === "undefined") return false;
  const before = new URL(previous, window.location.origin);
  const target = new URL(href, window.location.origin);
  if (before.pathname !== "/" || target.pathname !== "/" || before.searchParams.has("q")) return false;
  return (before.searchParams.get("category") ?? "") === (target.searchParams.get("category") ?? "");
}
