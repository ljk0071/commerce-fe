"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import styles from "./SiteHeader.module.css";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Link href={href} className={styles.navLink} aria-current={isCurrent(pathname, href) ? "page" : undefined}>
      {children}
    </Link>
  );
}
