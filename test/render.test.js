import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './loadApp.js';

let app, window;
beforeEach(() => {
  const loaded = loadApp();
  app = loaded.app;
  window = loaded.window;
});

const kpiValues = (window) =>
  [...window.document.querySelectorAll('#kpis .kpi-val')].map((el) => el.textContent.trim());

describe('render.kpis', () => {
  it('renders the total channel count and per-status tallies from state', () => {
    const all = Object.values(app.state.results);
    const ok = all.filter((r) => r.status === 'ok').length;
    const wa = all.filter((r) => r.status === 'wa').length;
    const er = all.filter((r) => r.status === 'er').length;

    const [total, okCell, waCell, erCell] = kpiValues(window);
    expect(total).toBe(String(app.ALL_CHANNELS.length));
    expect(okCell).toBe(String(ok));
    expect(waCell).toBe(String(wa));
    expect(erCell).toBe(String(er));
  });

  it('shows a numeric average health score in the 0..100 range', () => {
    const healthCell = kpiValues(window)[4]; // e.g. "62/100" -> textContent "62/100"
    const n = parseInt(healthCell, 10);
    expect(Number.isNaN(n)).toBe(false);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThanOrEqual(100);
  });

  it('recomputes the tallies after a channel status changes', () => {
    const before = parseInt(kpiValues(window)[1], 10); // "Funcionando" count
    // Flip the first ok channel to er and re-render.
    const okChannel = app.ALL_CHANNELS.find((c) => app.state.results[c.id].status === 'ok');
    app.state.set(okChannel.id, { ...app.state.results[okChannel.id], status: 'er' });
    const after = parseInt(kpiValues(window)[1], 10);
    expect(after).toBe(before - 1);
  });
});

describe('render.all', () => {
  it('renders a card for every channel in the catalog', () => {
    const cards = window.document.querySelectorAll('#channelsRoot article.card');
    expect(cards.length).toBe(app.ALL_CHANNELS.length);
  });

  it('renders a group header for every catalog group', () => {
    const heads = window.document.querySelectorAll('#channelsRoot .group-head');
    expect(heads.length).toBe(app.CATALOG.groups.length);
  });
});
