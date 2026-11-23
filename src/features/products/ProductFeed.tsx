"use client";

import type { ReactNode } from "react";
import { ResponsiveList } from "@/features/feed/ResponsiveList";
import type { ProductSummary } from "@/lib/api/types";
import type { PageOf } from "@/lib/paging";
import { ProductCard } from "./ProductCard";
import styles from "./ProductFeed.module.css";

interface ProductFeedProps {
  listKey: string;
  endpoint: string;
  firstPage: PageOf<ProductSummary>;
  pagination: ReactNode;
  empty: ReactNode;
}

export function ProductFeed(props: ProductFeedProps) {
  return (
    <ResponsiveList
      {...props}
      noun="상품"
      listClassName={styles.grid}
      renderItem={(product, index) => <ProductCard product={product} priority={index === 0} />}
    />
  );
}
