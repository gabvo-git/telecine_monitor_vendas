# Testing

This project ships as a single self-contained `index.html` that runs offline
(`file://`). There is no build step and nothing to `import`, so the test suite
**boots the real `index.html` inside jsdom** and exercises the actual module
objects the page defines (`utils`, `state`, `scan`, `exp`, `share`, `render`,
`CATALOG`). Tests therefore run the exact code that ships — no duplication, no
drift, and the offline single-file distribution is untouched.

## Running

```bash
npm install      # one-time: installs vitest + jsdom
npm test         # run the suite once
npm run test:watch
```

## How it works

`test/loadApp.js` reads `index.html`, runs it in a jsdom window
(`runScripts: "dangerously"`), then appends a small capture `<script>` that
re-exports the page's top-level `const` modules onto `window.__APP__` (a later
script in the same realm can legally read earlier lexical bindings). Each test
file calls `loadApp()` to get a fresh, fully-booted instance.

External CDN libraries (XLSX, jsPDF, html2canvas) are not loaded in jsdom; the
app already guards every use behind `typeof … === 'undefined'` checks, so this
only affects the file-generating export functions, not the data logic.

## What is covered

| Area | File | Notes |
|------|------|-------|
| Health-score algorithm | `test/utils.test.js` | every branch + boundary, anchored to a real catalog channel |
| JSON extraction | `test/utils.test.js` | nested objects, prose, unbalanced/empty input |
| Label & class mappings | `test/utils.test.js` | friction/status/health, including out-of-range clamping |
| API response normalisation | `test/scan.test.js` | status whitelist, journey defaults, boolean coercion, tag/price fallbacks |
| API error handling | `test/scan.test.js` | non-OK responses, empty content, missing JSON (mocked `fetch`) |
| Catalog data integrity | `test/catalog.test.js` | required fields, unique ids, valid status, metric ranges |
| Export row building | `test/export.test.js` | column set, status labels, live-vs-baseline source |
| Email handling | `test/share.test.js` | validation regex, dedup, trailing-punctuation stripping |
| KPI & card rendering | `test/render.test.js` | status tallies, average health, re-render after state change |

## Known issue surfaced by the suite

`utils.extractJSON` counts every `{`/`}` including braces **inside string
literals**, so a valid API response whose text contains a `}` inside a string
(common in Portuguese price details such as `"válido até 13/04 } promo"`) is
truncated into invalid JSON. This is documented by an `it.fails(...)` test in
`test/utils.test.js`: it is expected to fail today and will start reporting a
failure once `extractJSON` is made string-aware — that is the signal to remove
the `.fails` marker.
