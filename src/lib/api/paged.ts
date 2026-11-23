import type { PageOf, UiPage } from "@/lib/paging";
import type { components } from "./schema";

type PageMetadata = components["schemas"]["PageMetadata"];

export function toApiPage(page: UiPage): number {
  return page - 1;
}

export function fromPagedModel<T>(model: { content: T[]; page: PageMetadata }): PageOf<T> {
  return {
    items: model.content,
    page: (model.page.number + 1) as UiPage,
    totalPages: model.page.totalPages,
    totalElements: model.page.totalElements,
  };
}
