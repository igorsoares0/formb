// The standalone server does not include static assets; copy them next to it (see Next's output docs).
import { cpSync, existsSync } from "node:fs";

const target = ".next/standalone/apps/web";
if (!existsSync(target)) {
  console.error(`Missing ${target}; is output: "standalone" enabled?`);
  process.exit(1);
}
cpSync("public", `${target}/public`, { recursive: true });
cpSync(".next/static", `${target}/.next/static`, { recursive: true });
console.log("Standalone server ready: node .next/standalone/apps/web/server.js");
