declare const uiPageBrand: unique symbol;

/** A 1-based page number as it appears in ?page=N. The API's 0-based number never leaves src/lib/api. */
export type UiPage = number & { readonly [uiPageBrand]: true };

export const FIRST_PAGE = 1 as UiPage;
const MAX_PAGE = 10_000;

export function parseUiPage(raw: string | string[] | undefined | null): UiPage {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value >= 1 && value <= MAX_PAGE ? (value as UiPage) : FIRST_PAGE;
}

export interface PageOf<T> {
  items: T[];
  page: UiPage;
  totalPages: number;
  totalElements: number;
}
