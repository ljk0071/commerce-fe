"use client";

import "./globals.css";

/** Replaces the root layout, so it loads the global styles itself: the white ground, the type and the controls. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body style={{ padding: "2rem var(--page-inline)" }}>
        <title>오류 | OFFHOUR</title>
        <main style={{ display: "grid", justifyItems: "start", gap: "1rem" }}>
          <h1>문제가 생겼습니다</h1>
          <p role="alert">페이지를 표시하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minBlockSize: "var(--control-large)",
              paddingInline: "1.25rem",
              border: "1px solid var(--fg)",
              borderRadius: "var(--radius)",
              background: "var(--fg)",
              color: "var(--on-fg)",
              fontWeight: 700,
            }}
          >
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
