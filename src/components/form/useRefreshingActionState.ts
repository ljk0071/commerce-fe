"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";

/**
 * useActionState for an action that changes what the page shows. The action's refresh() sends the new page back
 * with its answer, but Next.js 16.5 drops that page when the current one was opened by a click that landed before
 * its prefetch finished (the order then shows 결제 완료 after it was cancelled). router.refresh() fetches it again.
 */
export function useRefreshingActionState<State>(action: (previous: Awaited<State>, formData: FormData) => Promise<State>, initial: Awaited<State>) {
  const router = useRouter();
  return useActionState<State, FormData>(async (previous, formData) => {
    try {
      return await action(previous, formData);
    } finally {
      router.refresh();
    }
  }, initial);
}
