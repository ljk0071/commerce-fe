"use client";

import { useLinkStatus } from "next/link";
import styles from "./LinkPending.module.css";

/** A small spinner inside a Link while its navigation is pending. Screen readers hear the route announcer instead. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden="true" className={styles.pending} /> : null;
}
