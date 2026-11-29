<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/banner/image-attribution-logger-readme-1280x320-dark.png">
  <img src="brand/banner/image-attribution-logger-readme-1280x320.png" alt="Image Attribution Logger: Log an image's source and credit to your own Google Sheet in one click." width="100%">
</picture>

# Image Attribution Logger

**Stop leaving images out of your articles because you forgot where you found them.**

One click on an image page logs where the image came from to your own Google Sheet, and saves the image with a matching name.

- **One click**, about two seconds per image
- **Free to run**: the endpoint is a Google Apps Script web app in your own Google account
- **Private**: rows go only to your Sheet; nothing passes through anyone else's server
- **Photographer lookup** through the Unsplash and Pexels APIs; other sites fall back to what the page shows

Built for Substack writers, bloggers and other writers who want proper credit lines without manual tracking.

## How it works

```text
[Bookmarklet, clicked on an image page]
       ↓ reads the page title, URL, photographer and best image URL
[Your Apps Script web app]  (checks your secret token)
       ↓ looks up the photographer (Unsplash / Pexels APIs)
[Your Google Sheet]  (one attribution row)

[Bookmarklet, after the request]
       ↓ saves two files to Downloads
camelCaseName.ext + camelCaseName.meta.json
```

1. **Bookmarklet** scrapes the page title, URL, photographer, and the best image URL from the page DOM (an Unsplash/Pexels CDN `<img>` first, then `og:image`, then the largest direct-URL `<img>`)
2. **GET request** sends that metadata, with your secret token, to your web app URL
3. **Apps Script** verifies the token (and rejects everything if none is set), fetches the photographer from the Unsplash or Pexels API when it can, builds the credit line and appends a row to your Sheet
4. **Downloads**: after the sheet request fires, the bookmarklet saves `camelCaseName.meta.json` (name, source URL, photographer, license, image URL), then fetches that image as a blob and saves it as `camelCaseName.ext` (extension from the image URL or its `fm=` parameter; defaults to `.jpg`)
5. **Alert** reports the result. The sheet request is sent `no-cors`, so the bookmarklet can't see Apps Script's reply: "Sheet row sent" means the request went out, not that the token was accepted. Check the Sheet if in doubt.

## Setup (about 10 minutes)

### 1. Make the Sheet

Make a new Google Sheet, then **File → Import → Upload** [template/image-attribution-log.xlsx](template/image-attribution-log.xlsx) and choose **Replace spreadsheet**. That gives you the `Sheet1` tab with the column headers from [Sheet structure](#sheet-structure), plus an About tab. (Or make the tab yourself: name it `Sheet1` and put those headers in row 1.) Copy the Sheet's ID from the URL: `docs.google.com/spreadsheets/d/[THIS_PART]/edit`.

### 2. Create the Apps Script project

At [script.google.com](https://script.google.com), create a project and paste in the whole of [Code.gs](Code.gs). In **Project Settings → Script Properties**, add:

| Property | Value | Where to get it |
|----------|-------|-----------------|
| `SECRET_TOKEN` | A random string of 16+ characters | `openssl rand -hex 20`, or a password generator |
| `SHEET_ID` | Your Sheet's ID | Step 1 |
| `UNSPLASH_ACCESS_KEY` | Your Unsplash API key | https://unsplash.com/developers |
| `PEXELS_ACCESS_KEY` | Your Pexels API key | https://www.pexels.com/api/ |

The two API keys are optional; without them the photographer comes only from the page. `LEDGER_API_URL` and `LEDGER_API_TOKEN` are also optional and only used by the [author's routing pipeline](docs/personal-pipeline.md); leave them unset.

**Why the token matters:** your web app URL is a front door. Without the token, anyone who found the URL could write rows into your Sheet.

### 3. Deploy the web app

- **Deploy → New deployment**, gear icon → **Web app**
- **Execute as:** Me. **Who has access:** Anyone (the token is what keeps others out)
- **Deploy**, then copy the **Web App URL** (it ends in `/exec`)

After changing Code.gs later: **Deploy → Manage deployments**, pencil icon, **Version: New version**, **Deploy**. The URL stays the same.

### 4. Build the bookmarklet

Put your token and URL in a file named `.credentials` in this folder (it is gitignored, so they never get committed):

```text
SECRET_TOKEN=your-random-string
WEB_APP_URL=https://script.google.com/macros/s/your-deployment-id/exec
```

Then:

```bash
npm ci
npm run build
```

It prints the finished bookmarklet. `bookmarklet.js` is the readable source; it only carries the placeholders `YOUR_SECRET_TOKEN_HERE` and `YOUR_WEB_APP_URL_HERE`.

### 5. Install it in Chrome

1. Right-click the bookmarks bar → **Add page**
2. **Name:** `📸 Log Image`
3. **URL:** delete what's there and paste the bookmarklet from step 4
4. **Save**

Built and tested in Chrome. Other browsers should work but haven't been tried.

## Using it

1. Open an image page (Unsplash, Pexels, Pixabay or any page with an image)
2. Click **📸 Log Image**
3. The bookmarklet sends the row to your Google Sheet **and** downloads the image automatically
4. An alert shows the name, photographer and source, and whether the image downloaded
5. The files land in your default Downloads folder as `camelCaseName.ext` and `camelCaseName.meta.json`

If the image host blocks cross-origin fetches (CORS), the alert says so and gives the filename to save it under by hand. Chrome may ask once to allow the page to download multiple files; allow it.

## Sheet structure

Columns in order, starting at A, on the tab named `Sheet1`.

| Col | Header | Filled by | Notes |
|-----|--------|-----------|-------|
| A | Timestamp | Apps Script | Time of capture |
| B | Name | Bookmarklet | Page title in camelCase, also the downloaded filename |
| C | Source URL | Bookmarklet | The page you were on |
| D | Photographer | API or page | `UNKNOWN` when neither gives a name |
| E | License | Bookmarklet | Label for the site's license, or `MANUAL CHECK REQUIRED` |
| F | Post title | Optional title server | Empty unless you run the [title server](docs/personal-pipeline.md) |
| G | Attribution | Apps Script | Ready-to-paste credit line |
| H | status | Apps Script | `staged` at capture |
| I–K | placed_in, placed_date, target | Optional ledger | Empty unless you run the [routing pipeline](docs/personal-pipeline.md) |
| L | image_src | Bookmarklet | Direct image URL, handy for thumbnails |

## Security reminders

- Never commit a real token, API key or web app URL; `.credentials` is gitignored for that reason
- Script Properties stay private to your Apps Script project
- If your token leaks, set a new `SECRET_TOKEN` in Script Properties, update `.credentials` and rebuild the bookmarklet
- Keep the Sheet itself private

## Your own instance

Each person deploys their own web app writing to their own Sheet. A team could share one deployment's URL and token and write to one shared Sheet; that should work but hasn't been tested much.

## Development

```bash
npm ci
npm test      # Jest: helpers, the token check in Code.gs, and the bookmarklet build
npm run build # prints the bookmarklet
```

The author's own extras (a downloads watcher that files images into project folders, a post-title server, and a ledger mirror) are documented in [docs/personal-pipeline.md](docs/personal-pipeline.md). None of them are needed to use the logger.

---

<sub>**AN OAT TOOL** from [Owen's Applied Thinking](https://owensappliedthinking.com/): *Where reasoning meets the real world.*</sub>
