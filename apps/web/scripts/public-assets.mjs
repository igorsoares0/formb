/**
 * Builds the public form bundle (packages/renderer) and copies it, with the self-hosted theme
 * fonts, to public/_formline/ where the /f/[slug] page loads them.
 * Usage: node scripts/public-assets.mjs [--watch]
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, watch } from "node:fs";
import path from "node:path";
import { writeFileSync } from "node:fs";
import { buildEmbed } from "../../../packages/embed/scripts/build.mjs";
import { buildPublic } from "../../../packages/renderer/scripts/build-public.mjs";

const web = path.resolve(import.meta.dirname, "..");
const out = path.join(web, "public/_formline");

async function sync() {
  const { dir } = await buildPublic();
  rmSync(out, { recursive: true, force: true });
  mkdirSync(path.join(out, "fonts"), { recursive: true });
  for (const file of readdirSync(dir)) copyFileSync(path.join(dir, file), path.join(out, file));
  // The embed script is served from the site root: /embed.js
  writeFileSync(path.join(web, "public/embed.js"), await buildEmbed());
  // Theme artwork (e.g. the Hinterland background), served at /_formline/themes/.
  const themes = path.resolve(web, "../../packages/renderer/assets/themes");
  mkdirSync(path.join(out, "themes"), { recursive: true });
  for (const file of readdirSync(themes)) copyFileSync(path.join(themes, file), path.join(out, "themes", file));
  // Template artwork (e.g. the Atelier cover), served at /_formline/templates/.
  const templates = path.resolve(web, "../../packages/renderer/assets/templates");
  mkdirSync(path.join(out, "templates"), { recursive: true });
  for (const file of readdirSync(templates)) copyFileSync(path.join(templates, file), path.join(out, "templates", file));
  const fonts = JSON.parse(readFileSync(path.join(web, "lib/public-fonts.json"), "utf8"));
  for (const font of Object.values(fonts)) {
    for (const file of font.files) copyFileSync(path.join(web, file.src), path.join(out, "fonts", path.basename(file.src)));
  }
}

await sync();
if (process.argv.includes("--watch")) {
  let timer;
  for (const dir of ["../../packages/renderer/src", "../../packages/embed/src"]) {
    watch(path.resolve(web, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => sync().catch((e) => console.error(e.message)), 200);
    });
  }
  console.log("[public] watching packages/renderer for changes…");
}
