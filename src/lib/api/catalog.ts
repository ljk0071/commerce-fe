import "server-only";
import { cache } from "react";
import type { PageOf } from "@/lib/paging";
import { api, call } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { Category, ProductDetail, ProductQuery, ProductSummary } from "./types";

export const PRODUCT_PAGE_SIZE = 24;
/** The catalog's cap on ?size, from contract/openapi.yaml. The home's curated rows ask for this much at once. */
export const MAX_PRODUCT_PAGE_SIZE = 60;

/** Memoized per request, so metadata and the page share one call. */
export const listCategories = cache((): Promise<Category[]> => call(api.GET("/api/v1/categories")));

export async function listProducts(query: ProductQuery, size = PRODUCT_PAGE_SIZE): Promise<PageOf<ProductSummary>> {
  const model = await call(
    api.GET("/api/v1/products", {
      params: {
        query: {
          page: toApiPage(query.page),
          size,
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
export const getProduct = cache(async (productId: string): Promise<ProductDetail | null> => {
  try {
    return await call(api.GET("/api/v1/products/{productId}", { params: { path: { productId } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
    throw error;
  }
});
