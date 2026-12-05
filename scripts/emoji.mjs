/*
 * Copies the vector emojis the slides draw (Twemoji) from their package into
 * public/emoji, where the browser loads them. Runs after every install and
 * before every build; it does nothing when the files are already there.
 */
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "public", "emoji");

let source;
try {
  source = dirname(createRequire(import.meta.url).resolve("@twemoji/svg/package.json"));
} catch {
  console.warn("emoji: @twemoji/svg is not installed; slides will use the device's own emojis.");
  process.exit(0);
}

const files = readdirSync(source).filter((name) => name.endsWith(".svg"));
mkdirSync(target, { recursive: true });
const present = new Set(readdirSync(target));
const missing = files.filter((name) => !present.has(name));
for (const name of missing) copyFileSync(join(source, name), join(target, name));
if (missing.length) console.log(`emoji: ${missing.length} files copied to public/emoji`);
