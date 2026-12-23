import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { IntentLink as Link } from "@/components/IntentLink";
import { LiveRegion } from "@/components/LiveRegion";
import { ModalSlot } from "@/components/ModalSlot";
import { NavigationProgress, UrlWatcher } from "@/components/NavigationProgress";
import { ScrollMemory } from "@/components/ScrollMemory";
import { SiteHeader } from "@/components/SiteHeader";
import { SwipeBack } from "@/components/SwipeBack";
import { Toaster } from "@/components/toast/Toaster";
import { MOTTO, SHOP_NAME } from "@/lib/brand";
import { CartFlash } from "@/features/cart/CartFlash";
import { CART_FLASH_COOKIE } from "@/lib/pending-add";
import { pretendard, wordmarkSerif } from "./fonts";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: SHOP_NAME, template: `%s | ${SHOP_NAME}` },
  description: `${MOTTO} 옷과 잡화를 파는 데모 상점`,
  other: { "text-scale": "scale" },
  // Safari on iOS turns emails, phone numbers and addresses in the text into links before React hydrates, which
  // changes the text React expects ("you@example.com 형식으로…", "010-1234-5678") and fails hydration.
  formatDetection: { email: false, address: false, telephone: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default async function RootLayout({ children, modal }: LayoutProps<"/">) {
  const cartFlash = (await cookies()).get(CART_FLASH_COOKIE)?.value;
  return (
    <html lang="ko" className={`${pretendard.variable} ${wordmarkSerif.variable}`}>
      <body>
        <a className="skip-link" href="#content">
          본문 바로가기
        </a>
        <NavigationProgress />
        {/* It reads the query to know when a search has landed; static pages such as 404 render it on the client. */}
        <Suspense fallback={null}>
          <UrlWatcher />
          <ScrollMemory />
        </Suspense>
        <SiteHeader />
        <main className={styles.main}>
          {children}
        </main>
        <ModalSlot>{modal}</ModalSlot>
        <footer className={styles.footer}>
          <p>이 상점은 데모입니다. 실제로 결제되거나 배송되지 않습니다.</p>
          <p>
            <Link href="/credits">사진 출처</Link>
          </p>
        </footer>
        <LiveRegion />
        <Toaster />
        <CartFlash flash={cartFlash} />
        <SwipeBack />
      </body>
    </html>
  );
}
