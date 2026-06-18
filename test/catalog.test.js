import { describe, it, expect, beforeAll } from 'vitest';
import { loadApp } from './loadApp.js';

let CATALOG, ALL_CHANNELS;
beforeAll(() => {
  const app = loadApp().app;
  CATALOG = app.CATALOG;
  ALL_CHANNELS = app.ALL_CHANNELS;
});

const VALID_STATUS = ['ok', 'wa', 'er'];

describe('CATALOG integrity', () => {
  it('flattens every group channel into ALL_CHANNELS', () => {
    const fromGroups = CATALOG.groups.reduce((n, g) => n + g.channels.length, 0);
    expect(ALL_CHANNELS).toHaveLength(fromGroups);
    expect(ALL_CHANNELS.length).toBeGreaterThan(0);
  });

  it('gives every channel a unique id', () => {
    const ids = ALL_CHANNELS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('requires the core descriptive fields on every channel', () => {
    for (const ch of ALL_CHANNELS) {
      expect(ch, ch.id).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        host: expect.any(String),
        kind: expect.any(String),
        kindLabel: expect.any(String),
        url: expect.stringMatching(/^https?:\/\//),
      });
      expect(ch.baseline, ch.id).toBeTruthy();
    }
  });

  it('uses only known status codes in baselines', () => {
    for (const ch of ALL_CHANNELS) {
      expect(VALID_STATUS, ch.id).toContain(ch.baseline.status);
    }
  });

  it('keeps journey metrics within their documented ranges', () => {
    for (const ch of ALL_CHANNELS) {
      const j = ch.baseline.journey;
      expect(j, ch.id).toBeTruthy();
      expect(j.friction, ch.id).toBeGreaterThanOrEqual(1);
      expect(j.friction, ch.id).toBeLessThanOrEqual(5);
      expect(j.ctaClarity, ch.id).toBeGreaterThanOrEqual(0);
      expect(j.ctaClarity, ch.id).toBeLessThanOrEqual(5);
      expect(j.stepsToCheckout, ch.id).toBeGreaterThanOrEqual(0);
      expect(typeof j.priceVisible, ch.id).toBe('boolean');
      expect(typeof j.requiresCEP, ch.id).toBe('boolean');
      expect(typeof j.requiresLogin, ch.id).toBe('boolean');
    }
  });

  it('marks an error/skipped channel with no purchasable price', () => {
    const tim = ALL_CHANNELS.find((c) => c.id === 'tim');
    expect(tim.skip).toBe(true);
    expect(tim.baseline.status).toBe('er');
    expect(tim.baseline.price).toBeNull();
  });
});
