/**
 * Runs the mock server and next dev together, with no extra dependency.
 * With TUNNEL_HOSTNAME set, it also runs the Cloudflare tunnel TUNNEL_NAME (default commerce-fe-dev)
 * and serves the app on https://TUNNEL_HOSTNAME. Run `npm run tunnel:setup` once first.
 * Ctrl+C stops all; if one exits, the others are stopped too.
 */
import { spawn, type ChildProcess } from "node:child_process";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:8080";
const tunnelHostname = process.env.TUNNEL_HOSTNAME;
const tunnelName = process.env.TUNNEL_NAME ?? "commerce-fe-dev";
const tunnelEnv = tunnelHostname ? { TUNNEL_HOSTNAME: tunnelHostname, MOCK_PUBLIC_URL: `https://${tunnelHostname}` } : {};
const env = { ...process.env, ...tunnelEnv, API_BASE_URL: apiBaseUrl };

const children: ChildProcess[] = [
  spawn(process.execPath, ["mock-server/server.ts"], { stdio: "inherit", env }),
  spawn("npx", ["next", "dev"], { stdio: "inherit", env }),
];
if (tunnelHostname) {
  children.push(
    spawn("cloudflared", ["tunnel", "--no-autoupdate", "run", "--url", "http://localhost:3000", tunnelName], { stdio: "inherit" }),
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
