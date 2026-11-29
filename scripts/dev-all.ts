/**
 * Runs the mock server and next dev together, with no extra dependency. MOCK=0 skips the mock (use a real backend at API_BASE_URL).
 * With TUNNEL_HOSTNAME set, it also runs the Cloudflare tunnel TUNNEL_NAME (default commerce-fe-dev)
 * and serves the app on https://TUNNEL_HOSTNAME. Run `npm run tunnel:setup` once first.
 * Ctrl+C stops all; if one exits, the others are stopped too.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:8080";
const tunnelHostname = process.env.TUNNEL_HOSTNAME;
const tunnelName = process.env.TUNNEL_NAME ?? "commerce-fe-dev";
const withMock = process.env.MOCK !== "0";
const tunnelEnv = tunnelHostname ? { TUNNEL_HOSTNAME: tunnelHostname } : {};
const env = { ...process.env, ...tunnelEnv, API_BASE_URL: apiBaseUrl };
// PORT is next dev's port (the desktop app's preview sets it). The mock takes its port from API_BASE_URL, not PORT.
const appPort = Number(process.env.PORT ?? 3000);
const mockEnv = { ...env, PORT: new URL(apiBaseUrl).port || "8080" };

function portInUse(port: number) {
  return new Promise<boolean>((resolve) => {
    const server = createServer()
      .once("error", () => resolve(true))
      .once("listening", () => server.close(() => resolve(false)))
      .listen(port);
  });
}

const ports = withMock ? [appPort, Number(mockEnv.PORT)] : [appPort];
const busy = (await Promise.all(ports.map(async (port) => ((await portInUse(port)) ? port : null)))).filter((port) => port !== null);
if (busy.length > 0) {
  console.error(`Port ${busy.join(", ")} is in use. Run "npm run dev:stop" to stop an earlier dev:all or dev:tunnel:fe, or free the port.`);
  process.exit(1);
}

const children: ChildProcess[] = [spawn("npx", ["next", "dev"], { stdio: "inherit", env })];
if (withMock) children.push(spawn(process.execPath, ["mock-server/server.ts"], { stdio: "inherit", env: mockEnv }));
if (tunnelHostname) {
  children.push(
    spawn("cloudflared", ["tunnel", "--no-autoupdate", "run", "--url", `http://localhost:${appPort}`, tunnelName], { stdio: "inherit" }),
  );
  console.log(`\n  Tunnel: https://${tunnelHostname}\n`);
}

let stopping = false;
function stopAll(exitCode: number) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
}

for (const child of children) child.on("exit", (code) => stopAll(code ?? 0));
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
