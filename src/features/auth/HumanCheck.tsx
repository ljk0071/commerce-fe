"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import formStyles from "@/components/form/form.module.css";

/** The part of Cloudflare's script used here: https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/ */
interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** The narrowest the widget gets when it fills its container. In less room it takes its compact shape. */
const FLEXIBLE_MIN_WIDTH = 300;

/**
 * Cloudflare Turnstile's check that a person is there, for people who share an IP address with many others (a mobile
 * carrier, an office). Most pass it without doing anything. The widget puts its token in the form around it as
 * humanCheckToken. A token works once, so every new `attempt` (the form's last refusal) draws a new widget.
 */
export function HumanCheck({ siteKey, attempt }: { siteKey: string; attempt: object }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const { turnstile } = window;
    const box = boxRef.current;
    if (!ready || !turnstile || !box) return;
    const widgetId = turnstile.render(box, {
      sitekey: siteKey,
      language: "ko",
      size: box.clientWidth < FLEXIBLE_MIN_WIDTH ? "compact" : "flexible",
      "response-field-name": "humanCheckToken",
      callback: () => setBroken(false),
      // True tells Turnstile the error is shown here. It goes on trying by itself.
      "error-callback": () => {
        setBroken(true);
        return true;
      },
    });
    return () => {
      if (widgetId !== undefined) turnstile.remove(widgetId);
    };
  }, [ready, siteKey, attempt]);

  return (
    <div>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setBroken(true)} />
      <div ref={boxRef} />
      <p role="status" className={formStyles.hint}>
        {broken ? "사람인지 확인하지 못했습니다. 네트워크를 확인하거나 잠시 후 다시 시도해 주세요." : null}
      </p>
    </div>
  );
}
