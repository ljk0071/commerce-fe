import type { ProductQuery, ProductSummary } from "@/lib/api/types";
import { MOTTO } from "@/lib/brand";
import { FIRST_PAGE } from "@/lib/paging";

/**
 * What the shop puts above the list on its own front page. The copy here says only what the catalog already
 * says: a category and a season. No sale window, no sales figures, no reviews, because the catalog has none.
 */

/** One editorial banner: real catalog photos, a headline, and the category list it opens. */
export interface HomeBanner {
  eyebrow: string;
  headline: string;
  /** The shop's line, set on a line of its own above the blurb. */
  motto: string;
  blurb: string;
  /** The link the whole banner is, and its accessible name. */
  href: string;
  cta: string;
  /** The lead photo, which is the page's LCP image. */
  lead: ProductSummary;
  /** The two photos beside the lead. */
  supporting: ProductSummary[];
}

/** One row that scrolls sideways under the banner. */
export interface HomeShelf {
  id: string;
  title: string;
  /** null where the catalog has no filter for this row, in which case the row shows no "전체 보기". */
  link: { href: string; label: string } | null;
  products: ProductSummary[];
}

export interface HomeFeature {
  banner: HomeBanner | null;
  shelves: HomeShelf[];
}

/** The banner's spec. The category decides the photos, so the headline and the link cannot drift apart. */
export const BANNER = {
  category: "outer",
  eyebrow: "기획전",
  headline: "첫마디 겨울 아우터",
  /** The shop's line, on a line of its own above the blurb. */
  motto: MOTTO,
  blurb: "찬 바람 부는 날에도 첫마디가 가볍게 나오도록, 겨울 아우터를 모았습니다.",
  cta: "아우터 전체 보기",
} as const;

/** The banner shows one lead photo and two beside it. */
export const BANNER_PHOTOS = 3;
/** How many cards a row holds, and the fewest it needs before the row is worth showing. */
export const SHELF_SIZE = 12;
const SHELF_MINIMUM = 4;

interface ShelfSpec {
  id: string;
  title: string;
  link: { href: string; label: string } | null;
  /** Picks this row's products out of one page of the newest products. */
  pick: (newest: ProductSummary[]) => ProductSummary[];
}

/**
 * The rows, as a table rather than as branches, so a new row is one entry and the renderer never changes.
 * "지금 할인 중" has no link because the catalog has no discount-only filter; "새로 들어온 상품" points at the
 * full list further down the same page, which is sorted newest first.
 */
const SHELVES: readonly ShelfSpec[] = [
  {
    id: "on-sale",
    title: "지금 할인 중",
    link: null,
    pick: (newest) => newest.filter((product) => product.discountRate !== undefined),
  },
  {
    id: "new-in",
    title: "새로 들어온 상품",
    link: { href: "#all-products", label: "전체 상품 보기" },
    pick: (newest) => newest,
  },
];

/** The query the catalog needs for the banner's photos. */
export const bannerQuery = (): ProductQuery => ({
  category: BANNER.category,
  q: undefined,
  sort: "NEWEST",
  page: FIRST_PAGE,
});

/** The query the catalog needs for the rows: the newest products across every category. */
export const shelvesQuery = (): ProductQuery => ({
  category: undefined,
  q: undefined,
  sort: "NEWEST",
  page: FIRST_PAGE,
});

/** The banner, or null when the category has too few products to fill the grid. */
export function bannerFrom(products: ProductSummary[]): HomeBanner | null {
  const [lead, ...rest] = products.slice(0, BANNER_PHOTOS);
  if (!lead || rest.length < BANNER_PHOTOS - 1) return null;
  return {
    eyebrow: BANNER.eyebrow,
    headline: BANNER.headline,
    motto: BANNER.motto,
    blurb: BANNER.blurb,
    href: `/?category=${BANNER.category}`,
    cta: BANNER.cta,
    lead,
    supporting: rest,
  };
}

/** The rows that have enough products to be worth a row of their own. */
export function shelvesFrom(newest: ProductSummary[]): HomeShelf[] {
  return SHELVES.map(({ pick, ...shelf }) => ({ ...shelf, products: pick(newest).slice(0, SHELF_SIZE) })).filter(
    (shelf) => shelf.products.length >= SHELF_MINIMUM,
  );
}

/**
 * Whether "/" is the shop's front page rather than a filtered list. The banner and the rows show only here,
 * so a reader who has picked a category, searched or sorted sees the list alone.
 */
export function isFrontPage(query: ProductQuery): boolean {
  return query.page === FIRST_PAGE && !query.category && !query.q && query.sort === "NEWEST";
}
