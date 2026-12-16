import { test, type Page } from "@playwright/test";

/**
 * Captions for the specs a person can watch (npm run tour, npm run tour:edge). TOUR_PAUSE_MS > 0 slows each step and
 * shows its title at the bottom of the page; without it the steps run at full speed as ordinary e2e.
 */

export const PAUSE_MS = Number(process.env.TOUR_PAUSE_MS ?? 0);
export const WATCHED = PAUSE_MS > 0;

export const CAPTION_KEY = "e2e-tour-caption";

/** Draws the caption that sessionStorage holds on every page the tour opens. It is aria-hidden, so no locator sees it. */
export function installCaption(key: string) {
  const draw = () => {
    const text = sessionStorage.getItem(key);
    if (!text || !document.body) return;
    let box = document.getElementById(key);
    if (!box) {
      box = document.createElement("div");
      box.id = key;
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = [
        "position:fixed",
        "inset-inline:16px",
        "inset-block-end:16px",
        "z-index:2147483647",
        "pointer-events:none",
        "padding:12px 16px",
        "border-radius:12px",
        "background:rgb(25 31 40 / 0.88)",
        "color:#fff",
        "font:600 18px/1.4 system-ui, sans-serif",
        "text-align:center",
      ].join(";");
      document.body.append(box);
    }
    box.textContent = text;
  };
  (window as unknown as Record<string, () => void>).__drawTourCaption = draw;
  document.addEventListener("DOMContentLoaded", draw);
  new MutationObserver(draw).observe(document, { childList: true });
}

let stepNumber = 0;

/** Numbers the next test's steps from 1. */
export function resetSteps() {
  stepNumber = 0;
}

/** Starts a step: shows its caption and, when watched, gives the person time to read it. */
export async function step(page: Page, title: string, body: () => Promise<void>) {
  stepNumber += 1;
  const caption = `${stepNumber}. ${title}`;
  await test.step(caption, async () => {
    if (WATCHED) {
      await page
        .evaluate(
          ([key, text]) => {
            sessionStorage.setItem(key!, text!);
            (window as unknown as Record<string, (() => void) | undefined>).__drawTourCaption?.();
          },
          [CAPTION_KEY, caption],
        )
        .catch(() => {});
      await page.waitForTimeout(PAUSE_MS);
    }
    await body();
    if (WATCHED) await page.waitForTimeout(PAUSE_MS);
  });
}

/** Gets a test ready to be watched: steps count from 1 and every page it opens draws the caption. */
export async function watchable(page: Page) {
  resetSteps();
  await page.addInitScript(installCaption, CAPTION_KEY);
}
