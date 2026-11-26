import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LiveRegion } from "@/components/LiveRegion";
import { SiteHeader } from "@/components/SiteHeader";
import { Toaster } from "@/components/toast/Toaster";
/**
 * Pretendard (SIL OFL 1.1) self-hosted from its npm package. The dynamic subset splits the variable face by
 * unicode-range, so a page downloads only the slices its text needs and no request leaves for a font CDN.
 */
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "모아 상점", template: "%s | 모아 상점" },
  description: "옷과 잡화를 파는 데모 상점",
  other: { "text-scale": "scale" },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#content">
          본문 바로가기
        </a>
        <SiteHeader />
        <main className={styles.main}>{children}</main>
        <footer className={styles.footer}>
          <p>모아 상점은 데모 상점입니다. 실제로 결제되거나 배송되지 않습니다.</p>
          <p>
            <Link href="/credits">사진 출처</Link>
          </p>
        </footer>
        <LiveRegion />
        <Toaster />
      </body>
    </html>
  );
}
