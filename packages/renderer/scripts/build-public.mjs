/**
 * Builds the public form page from the same React components the editor uses, compiled against
 * Preact (via preact/compat) to keep respondent JavaScript small:
 *   dist/public/client.<hash>.js  browser bundle (hydration)
 *   dist/public-server.mjs        server renderer used by the web app's /f/[slug] route
 * Usage: node scripts/build-public.mjs [--watch]
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import * as esbuild from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
/** Spec: initial JS on the public page under 90 KB gzip. */
const BUDGET_GZIP_BYTES = 90 * 1024;

const alias = {
  react: "preact/compat",
  "react-dom": "preact/compat",
  "react/jsx-runtime": "preact/jsx-runtime",
};
const common = {
  bundle: true,
  alias,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  logLevel: "warning",
  absWorkingDir: root,
};

export async function buildPublic() {
  const css = (
    await esbuild.transform(readFileSync(path.join(root, "src/styles.css"), "utf8") + readFileSync(path.join(root, "src/public/base.css"), "utf8"), {
      loader: "css",
      minify: true,
    })
  ).code;

  const client = await esbuild.build({
    ...common,
    entryPoints: ["src/public/client.tsx"],
    format: "esm",
    platform: "browser",
    target: "es2020",
    minify: true,
    write: false,
  });
  const code = client.outputFiles[0].text;
  const hash = createHash("sha256").update(code).digest("hex").slice(0, 10);
  const clientFile = `client.${hash}.js`;
  rmSync(path.join(dist, "public"), { recursive: true, force: true });
  mkdirSync(path.join(dist, "public"), { recursive: true });
  writeFileSync(path.join(dist, "public", clientFile), code);

  await esbuild.build({
    ...common,
    entryPoints: ["src/public/server.tsx"],
    format: "esm",
    platform: "node",
    target: "node22",
    outfile: path.join(dist, "public-server.mjs"),
    define: { ...common.define, __PUBLIC_CSS__: JSON.stringify(css), __CLIENT_FILE__: JSON.stringify(clientFile) },
  });

  const gzip = gzipSync(code).length;
  const line = `[public] ${clientFile}: ${(code.length / 1024).toFixed(1)} KB, ${(gzip / 1024).toFixed(1)} KB gzip (budget ${BUDGET_GZIP_BYTES / 1024} KB)`;
  if (gzip > BUDGET_GZIP_BYTES) throw new Error(`${line} — over budget`);
  console.log(line);
  return { clientFile, dir: path.join(dist, "public"), gzipBytes: gzip };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildPublic();
  if (process.argv.includes("--watch")) {
    let timer;
    watch(path.join(root, "src"), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => buildPublic().catch((e) => console.error(e.message)), 150);
    });
    console.log("[public] watching for changes…");
  }
}

export function listPublicFiles() {
  return readdirSync(path.join(dist, "public"));
}
