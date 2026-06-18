/**
 * Test loader for the Telecine monitor.
 *
 * The app ships as a single self-contained `index.html` (it is opened offline
 * via file://), so there is nothing to `import`. Instead of duplicating the
 * logic or splitting the file (which would break offline distribution), this
 * helper boots the real `index.html` inside jsdom and hands the test the
 * actual module objects defined by the page. Tests therefore exercise exactly
 * the code that ships, with zero drift.
 *
 * The page's inline script declares its modules with top-level `const`
 * (`utils`, `state`, `scan`, ...). Those bindings live in the script's global
 * lexical scope and are not properties of `window`, so we append a second
 * <script> that re-exports them onto `window.__APP__`, where a later script in
 * the same realm can legally see the earlier lexical bindings.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '..', 'index.html'), 'utf8');

/**
 * Boot a fresh instance of the app.
 * @param {object} [opts]
 * @param {Function} [opts.fetchMock] replacement for window.fetch (for scan tests)
 * @returns {{ dom: JSDOM, window: Window, app: Record<string, any> }}
 */
export function loadApp({ fetchMock } = {}) {
  // Swallow "could not load script" noise from the CDN <script src> tags;
  // jsdom does not fetch them and the app guards every use behind typeof checks.
  const virtualConsole = new VirtualConsole();

  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
  });

  const { window } = dom;
  if (fetchMock) window.fetch = fetchMock;

  const capture = window.document.createElement('script');
  capture.textContent =
    'window.__APP__ = { CATALOG, ALL_CHANNELS, state, utils, logger, render, scan, exp, share };';
  window.document.body.appendChild(capture);

  if (!window.__APP__) {
    throw new Error('Failed to boot index.html in jsdom: modules were not captured.');
  }
  return { dom, window, app: window.__APP__ };
}
