#!/usr/bin/env bash
# Builds the static site for https://<user>.github.io/ktmorgan/ and pushes it to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build:pages
tmp=$(mktemp -d)
cp -R out/. "$tmp"
cd "$tmp"
git init -q -b gh-pages
git add -A
git -c user.name="${GIT_AUTHOR_NAME:-ktmorgan}" -c user.email="${GIT_AUTHOR_EMAIL:-ktmorgan@users.noreply.github.com}" commit -qm "Deploy $(date -u +%Y-%m-%dT%H:%MZ)"
git push -f "${1:-$(cd - >/dev/null && git remote get-url origin)}" gh-pages
echo "Deployed to gh-pages"
