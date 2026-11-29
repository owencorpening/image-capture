#!/bin/sh
# Builds the Chrome Web Store upload zip for the extension in extension/.
# Only the files Chrome needs go in; the extension's README stays out.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' extension/manifest.json)
[ -n "$version" ] || { echo "Could not read version from extension/manifest.json" >&2; exit 1; }
mkdir -p dist
out="$PWD/dist/image-attribution-logger-$version.zip"
rm -f "$out"
cd extension
zip -q -r -X "$out" manifest.json background.js capture.js options.html options.js icons
echo "Wrote dist/image-attribution-logger-$version.zip"
