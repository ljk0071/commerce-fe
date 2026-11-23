// Entry point: `node mock-server/server.ts` serves the mock API. Env: PORT, MOCK_LATENCY_MS, MOCK_FAIL_RATE, MOCK_PUBLIC_URL, MOCK_QUIET.
import { createServer } from 'node:http';
import { createApp } from './app.ts';

const env = process.env;
const port = Number(env.PORT ?? 8080);
const app = createApp({
  latencyMs: Number(env.MOCK_LATENCY_MS ?? 0),
  failRate: Number(env.MOCK_FAIL_RATE ?? 0),
  publicUrl: env.MOCK_PUBLIC_URL ?? `http://localhost:${port}`,
});
const quiet = env.MOCK_QUIET === '1';

createServer((req, res) => {
  const started = performance.now();
  if (!quiet) res.on('finish', () => console.log(`${req.method} ${req.url} ${res.statusCode} ${Math.round(performance.now() - started)}ms`));
  app(req, res);
}).listen(port, () => console.log(`mock server listening on http://localhost:${port}`));
