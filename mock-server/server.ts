// Entry point: `node mock-server/server.ts` serves the mock API.
// Env: PORT, MOCK_LATENCY_MS, MOCK_FAIL_RATE, MOCK_QUIET, FRONTEND_URL, and for Toss Payments:
//   FRONTEND_URL is the origin the links in the account mail open (default http://localhost:3000).
//   MOCK_TOSS=sandbox (default) calls the Toss test API; MOCK_TOSS=fake answers without network (Playwright uses it).
//   MOCK_TOSS_CLIENT_KEY and MOCK_TOSS_SECRET_KEY replace the public docs test keys with your own test keys.
import { createServer } from 'node:http';
import { createApp } from './app.ts';
import { createFakeToss, createSandboxToss, DOCS_CLIENT_KEY, DOCS_SECRET_KEY } from './toss.ts';

const env = process.env;
const port = Number(env.PORT ?? 8080);
const tossMode = env.MOCK_TOSS ?? 'sandbox';
if (tossMode !== 'sandbox' && tossMode !== 'fake') {
  console.error(`MOCK_TOSS must be sandbox or fake, not "${tossMode}".`);
  process.exit(1);
}
const quiet = env.MOCK_QUIET === '1';
const app = createApp({
  frontendUrl: env.FRONTEND_URL,
  // No mail leaves the mock, so whoever runs it reads the link here.
  onMail: quiet ? undefined : ({ to, subject, text }) => console.log(`\n--- mail to ${to}: ${subject}\n${text}\n---`),
  latencyMs: Number(env.MOCK_LATENCY_MS ?? 0),
  failRate: Number(env.MOCK_FAIL_RATE ?? 0),
  toss:
    tossMode === 'fake'
      ? createFakeToss()
      : createSandboxToss({ clientKey: env.MOCK_TOSS_CLIENT_KEY ?? DOCS_CLIENT_KEY, secretKey: env.MOCK_TOSS_SECRET_KEY ?? DOCS_SECRET_KEY }),
});

createServer((req, res) => {
  const started = performance.now();
  if (!quiet) res.on('finish', () => console.log(`${req.method} ${req.url} ${res.statusCode} ${Math.round(performance.now() - started)}ms`));
  app(req, res);
}).listen(port, () => console.log(`mock server listening on http://localhost:${port} (Toss: ${tossMode})`));
