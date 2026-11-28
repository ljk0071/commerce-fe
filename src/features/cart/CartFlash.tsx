"use client";

import { useEffect } from "react";
import { showToast } from "@/components/toast/toast-store";

/**
 * Shows the confirmation of a cart add that waited for login, once the page after the login has rendered: the
 * same toast a logged-in add shows. `flash` is the cookie's value, "<time>:<quantity>"; the time makes each
 * confirmation new, so a second one on the same page shows again. The cookie is cleared as it is shown.
 */
export function CartFlash({ flash }: { flash: string | undefined }) {
  useEffect(() => {
    if (!flash) return;
    document.cookie = "cart_added=; path=/; max-age=0; samesite=lax";
    const quantity = Number(flash.split(":")[1]);
    if (!Number.isSafeInteger(quantity) || quantity < 1) return;
    showToast(`장바구니에 ${quantity}개를 담았습니다.`, { action: { href: "/cart", label: "장바구니 보기" } });
  }, [flash]);
  return null;
}
