// Stops a run that needs a real backend when none answers at API_BASE_URL, with what to start instead of a stack trace.
const base = process.env.API_BASE_URL;
if (!base) throw new Error("API_BASE_URL is not set.");
try {
  const response = await fetch(`${base}/api/v1/categories`, { signal: AbortSignal.timeout(3_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
} catch (error) {
  console.error(`백엔드가 ${base}에서 응답하지 않습니다 (${error.message}).`);
  console.error("commerce-be에서 ./gradlew bootRun 으로 먼저 띄워 주세요. 토스 테스트 키(TOSS_CLIENT_KEY, TOSS_SECRET_KEY)가 필요합니다.");
  console.error("백엔드 없이 목 서버로 보려면 npm run tour:mock 을 쓰세요.");
  process.exit(1);
}
