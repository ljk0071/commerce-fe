import "server-only";
import type { PageOf, UiPage } from "@/lib/paging";
import { api, call } from "./client";
import { ApiError } from "./errors";
import { fromPagedModel, toApiPage } from "./paged";
import type { Category, ProductDetail, ProductSort, ProductSummary } from "./types";

export const PRODUCT_PAGE_SIZE = 24;

export interface ProductQuery {
  category: string | undefined;
  q: string | undefined;
  sort: ProductSort;
  page: UiPage;
}

export function listCategories(): Promise<Category[]> {
  return call(api.GET("/api/v1/categories"));
}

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

/** Returns null when the product does not exist. */
export async function getProduct(productId: number): Promise<ProductDetail | null> {
  try {
    return await call(api.GET("/api/v1/products/{productId}", { params: { path: { productId } } }));
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}
