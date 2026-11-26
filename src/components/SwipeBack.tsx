"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { enableSwipeBack } from "@/lib/swipe-back";

/**
 * Turns the iOS swipe-back gesture on for the whole shop. It renders nothing: the gesture draws its own
 * layer over the page while a finger is on it, and takes it away again on cleanup.
 */
export function SwipeBack() {
  const router = useRouter();
  useEffect(() => enableSwipeBack({ back: () => router.back() }), [router]);
  return null;
}
