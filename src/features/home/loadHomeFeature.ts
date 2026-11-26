import "server-only";
import { listProducts, MAX_PRODUCT_PAGE_SIZE } from "@/lib/api/catalog";
import {
  BANNER_PHOTOS,
  bannerFrom,
  bannerQuery,
  shelvesFrom,
  shelvesQuery,
  type HomeFeature,
} from "./curation";

/**
 * The front page's banner and rows, read from the catalog the list already uses. The two calls are
 * independent: a failed one costs its own block and leaves the product list below untouched.
 */
export async function loadHomeFeature(): Promise<HomeFeature> {
  const [outer, newest] = await Promise.allSettled([
    listProducts(bannerQuery(), BANNER_PHOTOS),
    listProducts(shelvesQuery(), MAX_PRODUCT_PAGE_SIZE),
  ]);
  return {
    banner: outer.status === "fulfilled" ? bannerFrom(outer.value.items) : null,
    shelves: newest.status === "fulfilled" ? shelvesFrom(newest.value.items) : [],
  };
}
