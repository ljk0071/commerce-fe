"use client";

import type { ReactNode } from "react";
import { ResponsiveList } from "@/features/feed/ResponsiveList";
import type { OrderSummary } from "@/lib/api/types";
import type { PageOf } from "@/lib/paging";
import { OrderCard } from "./OrderCard";
import styles from "./OrderFeed.module.css";

interface OrderFeedProps {
  listKey: string;
  endpoint: string;
  firstPage: PageOf<OrderSummary>;
  pagination: ReactNode;
  empty: ReactNode;
}

export function OrderFeed(props: OrderFeedProps) {
  return (
    <ResponsiveList
      {...props}
      noun="주문"
      listClassName={styles.list}
      renderItem={(order) => <OrderCard order={order} />}
    />
  );
}
