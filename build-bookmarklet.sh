#!/usr/bin/env bash
# Build the installable bookmarklet from bookmarklet.js.
#
# Reads two values from the gitignored .credentials file:
#   SECRET_TOKEN=<the SECRET_TOKEN you set in Apps Script's Script Properties>
#   WEB_APP_URL=<your Apps Script web app's /exec URL>
# (An older .credentials holding only the bare token still works for the
# token; WEB_APP_URL can then come from the environment.)
#
# Prints the bookmarklet to stdout. Paste it into a bookmark's URL field.
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -s .credentials ]]; then
  echo "❌ Missing .credentials — see README 'Build the bookmarklet'" >&2
  exit 1
fi

if grep -q '^SECRET_TOKEN=' .credentials; then
  TOKEN=$(grep '^SECRET_TOKEN=' .credentials | head -1 | cut -d= -f2- | tr -d ' \r\n')
else
  TOKEN=$(head -1 .credentials | tr -d ' \r\n' | sed 's/^[A-Z_]*=//')
fi
URL=$(grep '^WEB_APP_URL=' .credentials 2>/dev/null | head -1 | cut -d= -f2- | tr -d ' \r\n' || true)
URL=${URL:-${WEB_APP_URL:-}}

if [[ -z "$TOKEN" ]]; then
  echo "❌ No SECRET_TOKEN in .credentials" >&2; exit 1
fi
if [[ ! "$URL" =~ ^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$ ]]; then
  echo "❌ WEB_APP_URL missing or not an Apps Script /exec URL — add WEB_APP_URL=... to .credentials" >&2
  exit 1
fi

# Strip the 3-line comment header and the javascript:void( ... ); wrapper,
# inject the token and URL, minify the IIFE, strip the trailing semicolon,
# re-wrap in javascript:void(). tests/lib.test.js mirrors this pipeline.
MINIFIED=$(sed '1,3d' bookmarklet.js \
  | sed '1s/^javascript:void(//' \
  | sed '$s/);$//' \
  | sed "s/YOUR_SECRET_TOKEN_HERE/$TOKEN/" \
  | sed "s|YOUR_WEB_APP_URL_HERE|$URL|" \
  | npx terser --compress --mangle --format quote_style=1 \
  | sed 's/;$//')
if [[ -z "$MINIFIED" ]]; then
  echo "❌ Minification produced empty output" >&2
  exit 1
fi
echo "javascript:void($MINIFIED)"
