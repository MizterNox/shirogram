import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Keep CLI logs in the workspace without relocating the user's credentials.
const root = new URL("../", import.meta.url);
const logs = fileURLToPath(new URL("../../work/wrangler-logs/", root));
await mkdir(logs, { recursive: true });
const child = spawn(
  process.execPath,
  [
    fileURLToPath(new URL("node_modules/wrangler/bin/wrangler.js", root)),
    ...process.argv.slice(2),
  ],
  {
    cwd: fileURLToPath(root),
    stdio: "inherit",
    env: {
      ...process.env,
      WRANGLER_LOG_PATH: logs,
      WRANGLER_SEND_METRICS: "false",
    },
  },
);
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
