// Build index.html by inlining core.mjs into template.html.
// Usage: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const core = readFileSync(join(here, "core.mjs"), "utf8")
  .replace(/^export\s+/gm, "");
const template = readFileSync(join(here, "template.html"), "utf8");
if (!template.includes("/*__CORE__*/")) throw new Error("template placeholder missing");
const html = template.replace("/*__CORE__*/", () => core);
writeFileSync(join(here, "index.html"), html);
console.log(`index.html written (${html.length} bytes, self-contained)`);
