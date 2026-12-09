#!/usr/bin/env bash
# Runs every platform test. Needs Node 20+ and ffmpeg; Icecast (brew install icecast) for the Icecast test and
# PGlite in /private/tmp/textures-qa for the database test (each skips without them).
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -d server/relay/node_modules ]] || (cd server/relay && npm install --no-audit --no-fund >/dev/null)
echo "== content interface"; node tests/api.test.mjs | tail -1
echo "== relay";             node tests/relay.test.mjs | tail -1
echo "== icecast";           node tests/icecast.test.mjs | tail -1
echo "== journal";           node tests/journal.test.mjs | tail -1
echo "== cloudflare copy";   node tests/cf-stats.test.mjs | tail -1
echo "== database"
if [[ -d "${TEXTURES_QA_ROOT:-/private/tmp/textures-qa}/node_modules/@electric-sql/pglite" ]]; then node tests/schema.test.mjs 2>/dev/null | tail -1
else echo "Skipped: PGlite not installed (npm install --prefix /private/tmp/textures-qa @electric-sql/pglite)"; fi
echo "== syntax";            for f in web/*.js server/relay/*.mjs; do node --check "$f"; done; for f in server/setup/*.sh; do bash -n "$f"; done; echo "ok"
