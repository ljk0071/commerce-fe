import { describe, expect, it } from "vitest";
import type { ProductSummary } from "@/lib/api/types";
import { FIRST_PAGE, type UiPage } from "@/lib/paging";
import { BANNER, BANNER_PHOTOS, bannerFrom, type HomeShelf, isFrontPage, SHELF_SIZE, shelvesFrom } from "./curation";

const row = (shelves: HomeShelf[], id: string) => shelves.find((shelf) => shelf.id === id);

/** Product n, with the UUID id the backend sends. */
const idOf = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

function product(n: number, discountRate?: number): ProductSummary {
  return {
    id: idOf(n),
    brand: "브랜드",
    name: `상품 ${n}`,
    price: { amount: 39_000, currency: "KRW" },
    ...(discountRate === undefined ? {} : { listPrice: { amount: 59_000, currency: "KRW" }, discountRate }),
    thumbnail: { url: "https://images.unsplash.com/photo-1", alt: "", width: 800, height: 1000 },
    stockStatus: "IN_STOCK",
    category: { id: idOf(1001), slug: "outer", name: "아우터" },
  };
}

const list = (count: number, discounted: (id: number) => boolean = () => false) =>
  Array.from({ length: count }, (_, index) => product(index + 1, discounted(index + 1) ? 30 : undefined));

describe("bannerFrom", () => {
  it("takes the first photo as the lead and the next two beside it", () => {
    const banner = bannerFrom(list(8));

    expect(banner?.lead.id).toBe(idOf(1));
    expect(banner?.supporting.map((item) => item.id)).toEqual([idOf(2), idOf(3)]);
    expect(banner?.href).toBe(`/?category=${BANNER.category}`);
    expect(banner?.headline).toBe("겨울 아우터");
  });

  it("is nothing when the category cannot fill the grid", () => {
    expect(bannerFrom(list(BANNER_PHOTOS - 1))).toBeNull();
    expect(bannerFrom([])).toBeNull();
  });
});

describe("shelvesFrom", () => {
  it("keeps only discounted products in 지금 할인 중 and every product in 새로 들어온 상품", () => {
    const shelves = shelvesFrom(list(30, (id) => id % 3 === 0));

    expect(shelves.map((shelf) => shelf.id)).toEqual(["on-sale", "new-in"]);
    expect(row(shelves, "on-sale")?.products.every((item) => item.discountRate !== undefined)).toBe(true);
    expect(row(shelves, "on-sale")?.products.map((item) => item.id)).toEqual([3, 6, 9, 12, 15, 18, 21, 24, 27, 30].map(idOf));
    expect(row(shelves, "new-in")?.products.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(idOf));
  });

  it("holds at most a rowful", () => {
    const shelves = shelvesFrom(list(60, () => true));

    expect(row(shelves, "on-sale")?.products).toHaveLength(SHELF_SIZE);
    expect(row(shelves, "new-in")?.products).toHaveLength(SHELF_SIZE);
  });

  it("drops a row with too few products instead of showing a short one", () => {
    const shelves = shelvesFrom(list(10, (id) => id === 1));

    expect(shelves.map((shelf) => shelf.id)).toEqual(["new-in"]);
  });

  it("gives 새로 들어온 상품 the full list below it and 지금 할인 중 no link, because the catalog has no discount filter", () => {
    const shelves = shelvesFrom(list(30, () => true));

    expect(row(shelves, "on-sale")?.link).toBeNull();
    expect(row(shelves, "new-in")?.link).toEqual({ href: "#all-products", label: "전체 상품 보기" });
  });
});

describe("isFrontPage", () => {
  const front = { category: undefined, q: undefined, sort: "NEWEST", page: FIRST_PAGE } as const;

  it("is the unfiltered first page", () => {
    expect(isFrontPage(front)).toBe(true);
  });

  it("is not a category, a search, another sort or a later page", () => {
    expect(isFrontPage({ ...front, category: "outer" })).toBe(false);
    expect(isFrontPage({ ...front, q: "코트" })).toBe(false);
    expect(isFrontPage({ ...front, sort: "PRICE_ASC" })).toBe(false);
    expect(isFrontPage({ ...front, page: 2 as UiPage })).toBe(false);
  });
});
