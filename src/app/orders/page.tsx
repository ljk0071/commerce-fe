import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { Pagination } from "@/features/feed/Pagination";
import { OrderFeed } from "@/features/orders/OrderFeed";
import { listOrders } from "@/lib/api/orders";
import { parseUiPage } from "@/lib/paging";
import { withSession } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "주문 내역" };

function ordersHref(page: number) {
  return page > 1 ? `/orders?page=${page}` : "/orders";
}

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  const page = parseUiPage((await searchParams).page);
  const orders = await withSession(ordersHref(page), (session) => listOrders(session, page));
  return (
    <div className={styles.page}>
      <PageHeading>주문 내역</PageHeading>
      <OrderFeed
        listKey={`orders?page=${page}`}
        endpoint="/bff/orders"
        firstPage={orders}
        pagination={<Pagination page={page} totalPages={orders.totalPages} hrefFor={ordersHref} />}
        empty={
          <EmptyState action={{ href: page > 1 ? "/orders" : "/", label: page > 1 ? "첫 페이지로 가기" : "상품 보러 가기" }}>
            {page > 1 ? "이 페이지에는 주문이 없습니다." : "아직 주문한 상품이 없습니다."}
          </EmptyState>
        }
      />
    </div>
  );
}
