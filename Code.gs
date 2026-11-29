const SHEET_NAME = 'Sheet1';

// --- LOAD FROM SCRIPT PROPERTIES (never hardcode these) ---
const UNSPLASH_ACCESS_KEY = PropertiesService.getScriptProperties().getProperty('UNSPLASH_ACCESS_KEY');
const PEXELS_ACCESS_KEY   = PropertiesService.getScriptProperties().getProperty('PEXELS_ACCESS_KEY');
const SHEET_ID            = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
const SECRET_TOKEN        = PropertiesService.getScriptProperties().getProperty('SECRET_TOKEN');
const LEDGER_API_URL      = PropertiesService.getScriptProperties().getProperty('LEDGER_API_URL');
const LEDGER_API_TOKEN    = PropertiesService.getScriptProperties().getProperty('LEDGER_API_TOKEN');
// ----------------------------------------------------------

function toTitleCase(camel) {
  if (!camel || typeof camel !== 'string') {
    camel = '';
  }
  return camel
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace(/^./, str => str.toUpperCase());
}

// --- Pure helpers (no Apps Script services) ---------------------------
// lib.js loads these straight from this file for the Jest tests, so the
// tested code is the deployed code. Keep them free of Apps Script globals.

function isAuthorized(token, secret) {
  // Fails closed: with no SECRET_TOKEN configured, nothing is authorized.
  return !!secret && token === secret;
}

function extractUnsplashId(url) {
  if (!url.includes('unsplash.com/photos/')) return null;
  const parts = url.split('/');
  return parts[parts.length - 1].split('?')[0].split('#')[0] || null;
}

function extractPexelsId(url) {
  if (!url.includes('pexels.com/photo/')) return null;
  const pathOnly = url.split('?')[0].split('#')[0]; // strip query + hash first
  const pathAndQuery = pathOnly.split('.com')[1] || pathOnly.split('.co')[1];
  if (!pathAndQuery) return null;
  const segments = pathAndQuery.split('/').filter(s => s.length > 0);
  const last = segments[segments.length - 1];
  if (!last) return null;
  const match = last.match(/(\d+)$/);
  return match ? match[1] : null;
}

function buildAttributionString(name, photographer, url, license) {
  const clean = toTitleCase(name);
  const domainMatch = url.match(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n]+)/im);
  const domain = domainMatch ? domainMatch[1] : url;
  return `Image: ${clean}, by ${photographer}, Source: ${domain}. License: ${license}.`;
}

// -----------------------------------------------------------------------

function redactToken(params) {
  var copy = {};
  Object.keys(params || {}).forEach(function (k) {
    copy[k] = k === 'token' ? '[redacted]' : params[k];
  });
  return copy;
}

function doGet(e) {
  // Never log the token, valid or not (#1). Execution logs aren't a secret store.
  Logger.log('params: ' + JSON.stringify(redactToken(e.parameter)));

  // Security: reject requests without the correct token. Fails closed if
  // SECRET_TOKEN isn't set in Script Properties.
  if (!isAuthorized(e.parameter.token, SECRET_TOKEN)) {
    Logger.log('token mismatch — request rejected');
    return ContentService.createTextOutput("Unauthorized");
  }

  const data = e.parameter;
  const ss   = SpreadsheetApp.openById(SHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);

  const name      = data.name;
  const license   = data.license;
  const url       = data.url;
  const postTitle = data.postTitle || '';
  const imageSrc  = data.imageSrc  || '';
  let photographer = "UNKNOWN";

  // --- LOCAL API FETCH FUNCTIONS ---

  const fetchPexelsAuthor = (imageID) => {
    const apiUrl = `https://api.pexels.com/v1/photos/${imageID}`;
    const options = {
      method: 'get',
      headers: { 'Authorization': PEXELS_ACCESS_KEY }
    };
    try {
      const response = UrlFetchApp.fetch(apiUrl, options);
      const data = JSON.parse(response.getContentText());
      return data.photographer || "UNKNOWN";
    } catch (e) {
      return `PEXELS_ERROR: ${e.toString().substring(0, 50)}...`;
    }
  };

  const fetchUnsplashAuthor = (imageID) => {
    const apiUrl = `https://api.unsplash.com/photos/${imageID}?client_id=${UNSPLASH_ACCESS_KEY}`;
    try {
      const response = UrlFetchApp.fetch(apiUrl);
      const data = JSON.parse(response.getContentText());
      return (data.user && data.user.name) ? data.user.name : "UNKNOWN";
    } catch (e) {
      return `UNSPLASH_ERROR: ${e.toString().substring(0, 50)}...`;
    }
  };

  // --- API LOOKUP ---

  const unsplashId = extractUnsplashId(url);
  if (unsplashId) {
    photographer = fetchUnsplashAuthor(unsplashId);
  } else if (url.includes('pexels.com/photo/')) {
    const pexelsId = extractPexelsId(url);
    photographer = pexelsId ? fetchPexelsAuthor(pexelsId) : "PEXELS_ID_SLUG_FAIL";
  }

  // --- BUILD AND APPEND ROW ---

  const cleanName = toTitleCase(name);
  const attributionString = buildAttributionString(name, photographer, url, license);

  const rowData = [
    new Date(),          // A: Timestamp
    name,                // B: camelCase name
    url,                 // C: Source URL
    photographer,        // D: Photographer
    license,             // E: License
    postTitle,           // F: Substack post title (from ~/.image-watch-title)
    attributionString,   // G: Attribution string
    'staged',            // H: status — immediately visible in OAT image panel
    '',                  // I: placed_in
    '',                  // J: placed_date
    '',                  // K: target
    imageSrc             // L: image_src — direct CDN URL for thumbnail preview
  ];

  sheet.appendRow(rowData);

  // Forward the capture to the D1 ledger (source of truth for the OAT image
  // panel). Best-effort: a ledger outage must never break sheet logging.
  forwardToLedger({
    name: name,
    displayName: cleanName,
    sourceUrl: url,
    photographer: photographer,
    license: license,
    imageSrc: imageSrc,
    intakeSection: postTitle
  });

  return ContentService.createTextOutput("Success");
}

function forwardToLedger(capture) {
  if (!LEDGER_API_URL) return;
  try {
    UrlFetchApp.fetch(LEDGER_API_URL.replace(/\/$/, '') + '/captures/image', {
      method: 'post',
      contentType: 'application/json',
      headers: LEDGER_API_TOKEN ? { 'Authorization': 'Bearer ' + LEDGER_API_TOKEN } : {},
      payload: JSON.stringify(capture),
      muteHttpExceptions: true
    });
  } catch (e) {
    Logger.log('ledger forward failed: ' + e.toString());
  }
}

/**
 * Mirror the D1 ledger into the sheet.
 *
 * NOT wired to a trigger — superseded by an hourly Cloudflare Cron Trigger
 * on the ledger Worker itself (oat-tools/tools/d1/worker/sheetSync.js),
 * because Apps Script time-driven trigger auth could silently expire.
 * Kept here as a manual fallback only (Run ▶ from this editor).
 *
 * Upserts by Source URL (column C):
 *  - existing rows get their status columns (H–K) refreshed from the ledger,
 *    and F (post title) / L (image_src) filled in when empty
 *  - ledger assets with no matching row are appended
 *  - rows unknown to the ledger (pre-ledger history) are left untouched
 */
function syncFromLedger() {
  if (!LEDGER_API_URL) throw new Error('LEDGER_API_URL script property not set');

  const response = UrlFetchApp.fetch(LEDGER_API_URL.replace(/\/$/, '') + '/assets', {
    method: 'get',
    headers: LEDGER_API_TOKEN ? { 'Authorization': 'Bearer ' + LEDGER_API_TOKEN } : {},
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) {
    throw new Error('ledger fetch failed: HTTP ' + response.getResponseCode());
  }
  const assets = JSON.parse(response.getContentText()).assets || [];

  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  const values = sheet.getDataRange().getValues();
  const rowByUrl = {};
  for (let i = 1; i < values.length; i++) {
    const rowUrl = String(values[i][2] || '').trim();
    if (rowUrl && !(rowUrl in rowByUrl)) rowByUrl[rowUrl] = i + 1; // 1-indexed sheet row
  }

  let updated = 0, appended = 0;
  assets.forEach(asset => {
    const sourceUrl = String(asset.source_url || '').trim();
    if (!sourceUrl) return;
    if (asset.status === 'discarded' && !rowByUrl[sourceUrl]) return;

    const status     = asset.placement_status === 'placed' ? 'placed' : asset.status;
    const placedIn   = asset.draft_title || asset.draft_path || '';
    const placedDate = asset.placement_status === 'placed' && asset.placement_updated_at
      ? String(asset.placement_updated_at).slice(0, 10) : '';
    const target     = asset.placement_target || '';
    const postTitle  = asset.draft_title || asset.intake_section || '';

    const rowIndex = rowByUrl[sourceUrl];
    if (rowIndex) {
      sheet.getRange(rowIndex, 8, 1, 4).setValues([[status, placedIn, placedDate, target]]);
      if (!values[rowIndex - 1][5] && postTitle) sheet.getRange(rowIndex, 6).setValue(postTitle);
      if (!values[rowIndex - 1][11] && asset.image_src) sheet.getRange(rowIndex, 12).setValue(asset.image_src);
      updated++;
    } else {
      sheet.appendRow([
        asset.created_at ? new Date(asset.created_at) : new Date(),
        asset.source_name || asset.slug || asset.display_name || '',
        sourceUrl,
        asset.photographer || 'UNKNOWN',
        asset.license || '',
        postTitle,
        asset.attribution || '',
        status,
        placedIn,
        placedDate,
        target,
        asset.image_src || ''
      ]);
      appended++;
    }
  });

  Logger.log('syncFromLedger: ' + updated + ' updated, ' + appended + ' appended, ' + assets.length + ' ledger assets');
}
