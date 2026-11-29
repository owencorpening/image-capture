# Image Attribution Logger 0.1.0

First release of the Chrome extension.

- Right-click an image → **Log this image**, or click the toolbar button to log the page's main image
- Sends the capture to your own Apps Script web app (Code.gs), which writes the row to your own Google Sheet
- Shows the real result: a rejected token or an unreachable web app is reported, not hidden
- Downloads the image, named like its Sheet row, with an optional `.meta.json` provenance file
- Names each stock site's own license: Unsplash License, Pexels License, Pixabay Content License

Install from the Chrome Web Store, or load `extension/` unpacked. Setup: see the README.
