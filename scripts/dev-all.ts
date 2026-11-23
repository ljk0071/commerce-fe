/**
 * Runs the mock server and next dev together, with no extra dependency.
 * Ctrl+C stops both; if either one exits, the other is stopped too.
 */
import { spawn, type ChildProcess } from "node:child_process";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:8080";

const children: ChildProcess[] = [
  spawn(process.execPath, ["mock-server/server.ts"], { stdio: "inherit" }),
  spawn("npx", ["next", "dev"], { stdio: "inherit", env: { ...process.env, API_BASE_URL: apiBaseUrl } }),
];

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
