import { defineConfig, devices } from "@playwright/test";
import { API_BASE_URL, APP_URL, MOCK_PORT, USES_MOCK } from "./e2e/env";

/**
 * Runs the production build against the mock server, or against a real backend when API_BASE_URL is set.
 * Example: API_BASE_URL=http://localhost:8080 npm run test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 4,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: APP_URL,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "retain-on-failure",
  },
  // Chrome, Firefox and Safari's engine each run every spec. WebKit runs as an iPhone: Safari's users here are mostly
  // on one. Specs that need a size set DESKTOP or MOBILE themselves.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["iPhone 13"] } },
  ],
  webServer: [
    ...(USES_MOCK
      ? [
          {
            command: "node mock-server/server.ts",
            env: { PORT: String(MOCK_PORT), MOCK_QUIET: "1", MOCK_TOSS: "fake", FRONTEND_URL: APP_URL },
            url: `${API_BASE_URL}/api/v1/categories`,
            reuseExistingServer: Boolean(process.env.REUSE_SERVER),
          },
        ]
      : []),
    {
      command: `npm run build && npx next start -p ${new URL(APP_URL).port}`,
      env: { API_BASE_URL },
      url: `${APP_URL}/login`,
      reuseExistingServer: Boolean(process.env.REUSE_SERVER),
      timeout: 240_000,
    },
  ],
});
