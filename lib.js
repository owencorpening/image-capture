// lib.js — test entry point for the helpers.
//
// The Code.gs helpers are loaded straight from Code.gs (run in a sandbox
// with stubbed Apps Script services), so the tests exercise the code that
// actually deploys. toCamelCase and detectLicense live inside the
// self-contained bookmarklet, which can't import anything, so their
// reference copies stay here; tests/lib.test.js checks the bookmarklet
// build against them.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const sandbox = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
  Logger: { log: () => {} },
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8'), sandbox);

function toCamelCase(str) {
  str = (str || '').replace(/[^a-zA-Z0-9 ]/g, '').trim();
  return str.split(/\s+/).map((w, i) =>
    i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
  ).join('');
}

// Each free stock site has its own license; none of them is CC0.
//   Unsplash: https://unsplash.com/license
//   Pexels:   https://help.pexels.com/hc/en-us/articles/360042295174
//   Pixabay:  https://pixabay.com/service/license/
const LICENSES = {
  'unsplash.com': 'Unsplash License',
  'pexels.com':   'Pexels License',
  'pixabay.com':  'Pixabay Content License',
};

function detectLicense(url) {
  const m = String(url || '').match(/^(?:https?:\/\/)?([^\/?#:]+)/i);
  const host = m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  for (const site of Object.keys(LICENSES)) {
    if (host === site || host.endsWith('.' + site)) return LICENSES[site];
  }
  return 'MANUAL CHECK REQUIRED';
}

module.exports = {
  toCamelCase,
  toTitleCase: sandbox.toTitleCase,
  extractUnsplashId: sandbox.extractUnsplashId,
  extractPexelsId: sandbox.extractPexelsId,
  buildAttributionString: sandbox.buildAttributionString,
  detectLicense,
  isAuthorized: sandbox.isAuthorized,
  LICENSES,
};
