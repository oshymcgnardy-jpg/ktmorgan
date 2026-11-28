// After `next build` (static export), write out/sw.js with the list of every file to precache.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const out = "out";
if (!existsSync(out)) throw new Error("Run next build first (out/ not found)");
const files = [];
const walk = dir => readdirSync(dir).forEach(name => {
  const p = join(dir, name);
  if (statSync(p).isDirectory()) walk(p);
  else files.push(relative(out, p).split("\\").join("/"));
});
walk(out);
const skip = new Set(["sw.js", "404.html", ".nojekyll"]);
const list = files.filter(f => !skip.has(f) && !f.startsWith("404/") && !f.endsWith(".map")).sort();
const hash = createHash("sha256");
list.forEach(f => hash.update(f).update(readFileSync(join(out, f))));
const precache = ["./", ...list.map(f => "./" + f)];
const sw = readFileSync("scripts/sw-template.js", "utf8")
  .replace("__VERSION__", hash.digest("hex").slice(0, 12))
  .replace("__PRECACHE__", JSON.stringify(precache));
writeFileSync(join(out, "sw.js"), sw);
writeFileSync(join(out, ".nojekyll"), ""); // GitHub Pages: serve the _next/ folder
console.log(`sw.js: ${precache.length} files precached`);
