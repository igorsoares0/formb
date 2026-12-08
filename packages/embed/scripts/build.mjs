// Builds dist/embed.js (minified IIFE) and fails if it exceeds the 5 KB budget.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import * as esbuild from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const BUDGET = 5 * 1024;

export async function buildEmbed() {
  mkdirSync(path.join(root, "dist"), { recursive: true });
  const result = await esbuild.build({
    entryPoints: [path.join(root, "src/embed.ts")],
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2019",
    write: false,
    legalComments: "none",
  });
  const code = result.outputFiles[0].text;
  if (code.length > BUDGET) throw new Error(`[embed] ${code.length} bytes, over the ${BUDGET}-byte budget`);
  console.log(`[embed] embed.js: ${(code.length / 1024).toFixed(1)} KB (${(gzipSync(code).length / 1024).toFixed(1)} KB gzip)`);
  return code;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(path.join(root, "dist/embed.js"), await buildEmbed());
}
