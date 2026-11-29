#!/usr/bin/env bash
# Zip extension/ into dist/image-attribution-logger-<version>.zip, ready to
# upload to the Chrome Web Store. If a tag is given (vX.Y.Z), it must match
# manifest.json's version.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./extension/manifest.json').version")
TAG="${1:-}"
if [[ -n "$TAG" && "$TAG" != "v$VERSION" ]]; then
  echo "❌ Tag $TAG doesn't match extension/manifest.json version $VERSION" >&2
  exit 1
fi

mkdir -p dist
OUT="dist/image-attribution-logger-$VERSION.zip"
rm -f "$OUT"
# Only what Chrome loads: no README, no tests, no dotfiles.
(cd extension && zip -q -r -X "../$OUT" . -x 'README.md' -x '.*' -x '*/.*')
echo "$OUT"
