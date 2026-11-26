import type { Metadata, Viewport } from "next";
import { Black_Han_Sans } from "next/font/google";
import { LiveRegion } from "@/components/LiveRegion";
import { SiteHeader } from "@/components/SiteHeader";
import { Toaster } from "@/components/toast/Toaster";
import "./globals.css";
import styles from "./layout.module.css";

/** The stamp face for headings and stamps. next/font self-hosts every Hangul slice at build time. */
const displayFace = Black_Han_Sans({
  weight: "400",
  subsets: ["latin"],
  preload: false,
  display: "swap",
  variable: "--font-display-face",
});

export const metadata: Metadata = {
  title: { default: "모아 상점", template: "%s | 모아 상점" },
  description: "옷과 잡화를 파는 데모 상점",
  other: { "text-scale": "scale" },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#cdae82" },
    { media: "(prefers-color-scheme: dark)", color: "#1e1813" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={displayFace.variable}>
      <body>
        <a className="skip-link" href="#content">
          본문 바로가기
        </a>
        <SiteHeader />
        <main className={styles.main}>{children}</main>
        <footer className={styles.footer}>
          <p>모아 상점은 데모 상점입니다. 실제로 결제되거나 배송되지 않습니다.</p>
        </footer>
        <LiveRegion />
        <Toaster />
      </body>
    </html>
  );
}
