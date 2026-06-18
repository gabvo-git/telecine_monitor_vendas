import { describe, it, expect, beforeAll } from 'vitest';
import { loadApp } from './loadApp.js';

let utils;
beforeAll(() => {
  utils = loadApp().app.utils;
});

describe('utils.extractJSON', () => {
  it('returns a flat JSON object unchanged', () => {
    expect(utils.extractJSON('{"a":1}')).toBe('{"a":1}');
  });

  it('extracts a JSON object embedded in surrounding prose', () => {
    const text = 'Aqui está: {"a":1,"b":2} — fim.';
    expect(utils.extractJSON(text)).toBe('{"a":1,"b":2}');
  });

  it('handles nested objects by matching brace depth', () => {
    const text = 'noise {"a":{"b":{"c":3}},"d":4} noise';
    expect(JSON.parse(utils.extractJSON(text))).toEqual({ a: { b: { c: 3 } }, d: 4 });
  });

  it('returns null when there is no opening brace', () => {
    expect(utils.extractJSON('sem json aqui')).toBeNull();
  });

  it('returns null on an empty string', () => {
    expect(utils.extractJSON('')).toBeNull();
  });

  it('returns null when braces never balance', () => {
    expect(utils.extractJSON('{"a":1')).toBeNull();
  });

  // KNOWN BUG: extractJSON counts every brace, including braces that appear
  // inside string literals. A perfectly valid API response whose text contains
  // a "}" inside a string (common in Portuguese price details) is truncated
  // and produces invalid JSON. This `it.fails` documents the defect: it is
  // expected to fail today and will start reporting a failure (signalling "the
  // bug is fixed, remove .fails") once extractJSON becomes string-aware.
  it.fails('should not be confused by a "}" inside a string value', () => {
    const input = '{"detail":"válido até 13/04 } promo","ok":true}';
    expect(JSON.parse(utils.extractJSON(input))).toEqual({
      detail: 'válido até 13/04 } promo',
      ok: true,
    });
  });
});

describe('utils.healthScore', () => {
  const journey = (over = {}) => ({
    stepsToCheckout: 3,
    priceVisible: true,
    requiresCEP: false,
    requiresLogin: false,
    ctaClarity: 3,
    friction: 1,
    ...over,
  });

  it('returns null for missing input', () => {
    expect(utils.healthScore(null)).toBeNull();
    expect(utils.healthScore(undefined)).toBeNull();
  });

  it('returns null while checking or idle', () => {
    expect(utils.healthScore({ status: 'checking', journey: journey() })).toBeNull();
    expect(utils.healthScore({ status: 'idle', journey: journey() })).toBeNull();
  });

  it('returns 0 for an error channel regardless of journey', () => {
    expect(utils.healthScore({ status: 'er', journey: journey({ friction: 1, ctaClarity: 5 }) })).toBe(0);
  });

  it('scores a frictionless, transparent journey at the 100 ceiling', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ ctaClarity: 5 }) })).toBe(100);
  });

  it('applies a 10-point penalty per friction level above 1', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ friction: 5 }) })).toBe(60);
  });

  it('subtracts 15 when the price is not visible', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ priceVisible: false }) })).toBe(85);
  });

  it('subtracts 8 when a CEP is required', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ requiresCEP: true }) })).toBe(92);
  });

  it('penalises only the checkout steps beyond the 4th', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ stepsToCheckout: 4 }) })).toBe(100);
    expect(utils.healthScore({ status: 'ok', journey: journey({ stepsToCheckout: 6 }) })).toBe(92);
  });

  it('adjusts up or down for CTA clarity around the neutral value of 3', () => {
    expect(utils.healthScore({ status: 'ok', journey: journey({ ctaClarity: 1 }) })).toBe(94);
  });

  it('caps an attention (wa) channel at 70 even with a perfect journey', () => {
    expect(utils.healthScore({ status: 'wa', journey: journey({ ctaClarity: 5 }) })).toBe(70);
  });

  it('clamps to a floor of 0 for a thoroughly broken journey', () => {
    const score = utils.healthScore({
      status: 'ok',
      journey: journey({ friction: 5, priceVisible: false, requiresCEP: true, stepsToCheckout: 20, ctaClarity: 1 }),
    });
    expect(score).toBe(0);
  });

  it('matches the expected score for a real attention-class catalog channel (Claro)', () => {
    // friction 3, price hidden, CEP required, 5 steps, ctaClarity 3, status wa
    const claro = { status: 'wa', journey: journey({ friction: 3, priceVisible: false, requiresCEP: true, stepsToCheckout: 5, ctaClarity: 3 }) };
    expect(utils.healthScore(claro)).toBe(53);
  });
});

describe('utils.healthClass', () => {
  it('returns empty string for null', () => {
    expect(utils.healthClass(null)).toBe('');
  });
  it('classifies at and above the 75 threshold as ok', () => {
    expect(utils.healthClass(75)).toBe('ok');
    expect(utils.healthClass(100)).toBe('ok');
  });
  it('classifies the 45..74 band as wa', () => {
    expect(utils.healthClass(45)).toBe('wa');
    expect(utils.healthClass(74)).toBe('wa');
  });
  it('classifies below 45 as er', () => {
    expect(utils.healthClass(44)).toBe('er');
    expect(utils.healthClass(0)).toBe('er');
  });
});

describe('utils.frictionLabel & frictionColor', () => {
  it('maps each friction level 1..5 to a label', () => {
    expect([1, 2, 3, 4, 5].map(utils.frictionLabel)).toEqual([
      'Sem atrito', 'Mínimo', 'Moderado', 'Alto', 'Muito alto',
    ]);
  });
  it('clamps out-of-range friction values to the nearest label', () => {
    expect(utils.frictionLabel(0)).toBe('Sem atrito');
    expect(utils.frictionLabel(6)).toBe('Muito alto');
  });
  it('returns a colour for every in-range level and clamps the extremes', () => {
    expect(utils.frictionColor(1)).toBe('#1F6B3A');
    expect(utils.frictionColor(5)).toBe('#8B1A1A');
    expect(utils.frictionColor(0)).toBe('#1F6B3A');
    expect(utils.frictionColor(9)).toBe('#8B1A1A');
  });
});

describe('utils.statusLabel & statusClass', () => {
  it('labels every known status', () => {
    expect(utils.statusLabel('ok')).toBe('✓ Funciona');
    expect(utils.statusLabel('wa')).toBe('⚠ Atenção');
    expect(utils.statusLabel('er')).toBe('✗ Problema');
    expect(utils.statusLabel('checking')).toBe('Verificando…');
    expect(utils.statusLabel('idle')).toBe('Aguardando');
  });
  it('falls back to a dash for unknown statuses', () => {
    expect(utils.statusLabel('xx')).toBe('—');
  });
  it('maps statuses to CSS class fragments and defaults to idle', () => {
    expect(utils.statusClass('ok')).toBe('ok');
    expect(utils.statusClass('checking')).toBe('chk');
    expect(utils.statusClass('nope')).toBe('idle');
  });
});

describe('utils.dateStamp', () => {
  it('produces a YYYY-MM-DD stamp', () => {
    expect(utils.dateStamp()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
