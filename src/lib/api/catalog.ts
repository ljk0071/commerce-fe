import "server-only";
import { cache } from "react";
import type { PageOf } from "@/lib/paging";
import { api, call } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { Category, ProductDetail, ProductQuery, ProductSummary } from "./types";

export const PRODUCT_PAGE_SIZE = 24;

/** Memoized per request, so metadata and the page share one call. */
export const listCategories = cache((): Promise<Category[]> => call(api.GET("/api/v1/categories")));

export async function listProducts(query: ProductQuery): Promise<PageOf<ProductSummary>> {
  const model = await call(
    api.GET("/api/v1/products", {
      params: {
        query: {
          page: toApiPage(query.page),
          size: PRODUCT_PAGE_SIZE,
          category: query.category,
          q: query.q,
          sort: query.sort,
        },
      },
    }),
  );
  return fromPagedModel(model);
}

/** Returns null when the product does not exist. Memoized per request. */
export const getProduct = cache(async (productId: number): Promise<ProductDetail | null> => {
  try {
    return await call(api.GET("/api/v1/products/{productId}", { params: { path: { productId } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
    throw error;
  }
});
