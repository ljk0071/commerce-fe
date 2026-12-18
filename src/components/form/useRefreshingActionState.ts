"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";

/**
 * useActionState for an action that changes what the page shows. The action's refresh() sends the new page back
 * with its answer, but Next.js 16.5 drops that page when the current one was opened by a click that landed before
 * its prefetch finished (the order then shows 결제 완료 after it was cancelled). router.refresh() fetches it again.
 *
 * Not when the answer is to log in: the next click there leaves the app for a social login, which cancels the refresh.
 * Safari and Firefox report that as a failed fetch, and Next.js then loads this page again over the login.
 */
export function useRefreshingActionState<State extends { status: string }>(action: (previous: Awaited<State>, formData: FormData) => Promise<State>, initial: Awaited<State>) {
  const router = useRouter();
  return useActionState<State, FormData>(async (previous, formData) => {
    let refreshes = true;
    try {
      const next = await action(previous, formData);
      refreshes = next.status !== "login";
      return next;
    } finally {
      if (refreshes) router.refresh();
    }
  }, initial);
}
