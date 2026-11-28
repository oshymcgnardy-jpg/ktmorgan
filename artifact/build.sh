#!/usr/bin/env bash
# Builds artifact/ktmorgan-dashboard.html: one self-contained page for claude.ai.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf artifact/dist
npx esbuild artifact/entry.tsx --bundle --minify --format=iife --target=es2020 --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' --loader:.woff2=dataurl --loader:.woff=dataurl \
  --outdir=artifact/dist --log-level=error
node -e '
const fs=require("fs");
const css=fs.readFileSync("artifact/dist/entry.css","utf8");
const js=fs.readFileSync("artifact/dist/entry.js","utf8").replace(/<\/script/gi,"<\\/script");
fs.writeFileSync("artifact/ktmorgan-dashboard.html",`<title>KTmorgan Finanças</title>
<style>
:root{color-scheme:light dark;--bg:light-dark(#ab8e76,#40322b)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
html,body{margin:0;background:var(--bg);overflow-x:clip}
#root{display:flex;min-height:100svh}
${css}
</style>
<div id="root"></div>
<script>${js}</script>
`);'
echo "built artifact/ktmorgan-dashboard.html"
