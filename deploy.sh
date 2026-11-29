#!/usr/bin/env bash
set -euo pipefail

echo "▶ Building bookmarklet..."
BOOKMARKLET=$(./build-bookmarklet.sh)
if [[ -n "${DISPLAY:-}" ]] && command -v xclip >/dev/null && echo "$BOOKMARKLET" | xclip -selection clipboard >/dev/null 2>&1; then
  echo "$BOOKMARKLET" | xclip -selection primary >/dev/null 2>&1 || true
  echo "✅ Bookmarklet copied to clipboard"
else
  echo "$BOOKMARKLET" > /tmp/bookmarklet.txt
  echo "⚠️  No clipboard available — bookmarklet written to /tmp/bookmarklet.txt"
fi

echo "▶ Installing watch scripts..."
cp watch-images.py ~/.local/bin/watch-images
cp image-title-server.py ~/.local/bin/image-title-server
cp setpublished.sh ~/.local/bin/setpublished
chmod +x ~/.local/bin/watch-images ~/.local/bin/image-title-server ~/.local/bin/setpublished
echo "✅ Scripts installed to ~/.local/bin/"

echo "▶ Restarting services..."
systemctl --user restart image-watch
systemctl --user restart image-title-server
echo "✅ Services restarted"

echo ""
echo "Done. Paste clipboard into your bookmark URL field."
