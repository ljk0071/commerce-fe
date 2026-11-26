"use client";

import "./globals.css";

/** Replaces the root layout, so it loads the global styles itself: the kraft ground, the ink and the controls. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body style={{ padding: "2rem var(--page-inline)" }}>
        <title>오류 | 모아 상점</title>
        <main style={{ display: "grid", justifyItems: "start", gap: "1rem" }}>
          <h1>문제가 생겼습니다</h1>
          <p role="alert">페이지를 표시하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minBlockSize: "var(--control-size)",
              paddingInline: "1.25rem",
              border: "var(--stroke) solid var(--ink)",
              borderRadius: "var(--radius)",
              background: "var(--ink)",
              color: "var(--on-ink)",
              fontWeight: 800,
            }}
          >
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
