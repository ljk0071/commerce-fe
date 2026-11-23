"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", lineHeight: 1.6 }}>
        <title>오류 | 모아 상점</title>
        <main>
          <h1>문제가 생겼습니다</h1>
          <p role="alert">페이지를 표시하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          <button type="button" onClick={() => retry()} style={{ minBlockSize: "2.75rem", paddingInline: "1.25rem" }}>
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
