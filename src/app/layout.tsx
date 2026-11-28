import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LiveRegion } from "@/components/LiveRegion";
import { SiteHeader } from "@/components/SiteHeader";
import { SwipeBack } from "@/components/SwipeBack";
import { Toaster } from "@/components/toast/Toaster";
import { MOTTO, SHOP_NAME } from "@/lib/brand";
import { pretendard } from "./fonts";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: SHOP_NAME, template: `%s | ${SHOP_NAME}` },
  description: `${MOTTO} 옷과 잡화를 파는 데모 상점`,
  other: { "text-scale": "scale" },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={pretendard.variable}>
      <body>
        <a className="skip-link" href="#content">
          본문 바로가기
        </a>
        <SiteHeader />
        <main className={styles.main}>{children}</main>
        {modal}
        <footer className={styles.footer}>
          <p className={styles.motto}>{MOTTO}</p>
          <p>첫마디는 데모 상점입니다. 실제로 결제되거나 배송되지 않습니다.</p>
          <p>
            <Link href="/credits">사진 출처</Link>
          </p>
        </footer>
        <LiveRegion />
        <Toaster />
        <SwipeBack />
      </body>
    </html>
  );
}
