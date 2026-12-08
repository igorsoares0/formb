// Runs `next dev` alongside the public bundle watcher; stops both together.
import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["scripts/public-assets.mjs", "--watch"], { stdio: "inherit" }),
  spawn("next", ["dev", ...process.argv.slice(2)], { stdio: "inherit", shell: true }),
];
const stop = (code = 0) => {
  for (const child of children) child.kill("SIGTERM");
  process.exit(code);
};
for (const child of children) child.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
