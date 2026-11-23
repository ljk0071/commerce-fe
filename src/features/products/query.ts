import type { ProductQuery, ProductSort } from "@/lib/api/types";
import { FIRST_PAGE, parseUiPage, type UiPage } from "@/lib/paging";

type RawParams = Record<string, string | string[] | undefined>;

export const SORTS: readonly { value: ProductSort; label: string }[] = [
  { value: "NEWEST", label: "최신순" },
  { value: "PRICE_ASC", label: "낮은 가격순" },
  { value: "PRICE_DESC", label: "높은 가격순" },
];

const SLUG = /^[a-z0-9-]+$/;
const MAX_QUERY_LENGTH = 100;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Parses ?category, ?q, ?sort and ?page from the URL. Unknown or malformed values fall back to the defaults. */
export function parseProductQuery(params: RawParams | URLSearchParams): ProductQuery {
  const raw: RawParams = params instanceof URLSearchParams ? Object.fromEntries(params) : params;
  const category = first(raw.category);
  const q = first(raw.q)?.trim().slice(0, MAX_QUERY_LENGTH);
  const sort = SORTS.find((option) => option.value === first(raw.sort))?.value ?? "NEWEST";
  return {
    category: category && SLUG.test(category) ? category : undefined,
    q: q || undefined,
    sort,
    page: parseUiPage(raw.page),
  };
}

export type ProductFilter = Omit<ProductQuery, "page">;

export function productSearchParams(filter: ProductFilter, page: UiPage = FIRST_PAGE): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.category) params.set("category", filter.category);
  if (filter.q) params.set("q", filter.q);
  if (filter.sort !== "NEWEST") params.set("sort", filter.sort);
  if (page !== FIRST_PAGE) params.set("page", String(page));
  return params;
}

export function productListHref(filter: ProductFilter, page?: UiPage): string {
  const search = productSearchParams(filter, page).toString();
  return search ? `/?${search}` : "/";
}
