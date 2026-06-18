import { describe, it, expect } from 'vitest';
import { loadApp } from './loadApp.js';

const channel = { name: 'Teste', url: 'https://exemplo.com', kindLabel: 'Streaming direto' };

/** Build a window.fetch stub that resolves to the given payload. */
function fetchReturning({ ok = true, status = 200, data }) {
  return () => Promise.resolve({ ok, status, json: () => Promise.resolve(data) });
}

/** Wrap a model JSON object as the API's content envelope. */
function apiTextResponse(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj) }] };
}

function loadWith(payload) {
  return loadApp({ fetchMock: fetchReturning(payload) }).app.scan;
}

describe('scan._aiVerify — normalisation', () => {
  it('passes through a well-formed response and keeps a valid status', async () => {
    const scan = loadWith({ data: apiTextResponse({
      status: 'ok',
      price: { value: 'R$ 29,90/mês', detail: 'avulso', hasPromo: false },
      journey: { stepsToCheckout: 3, priceVisible: true, requiresCEP: false, requiresLogin: false, ctaClarity: 5, friction: 1, estimatedTime: '~2 min', offersPromo: false },
      situation: 's', rationale: 'r', recommendation: 'rec',
      tags: [{ c: 'tag-ok', l: 'Link direto' }], source: 'site · abr/2026',
    }) });
    const r = await scan._aiVerify(channel);
    expect(r.status).toBe('ok');
    expect(r.price.value).toBe('R$ 29,90/mês');
    expect(r.journey.ctaClarity).toBe(5);
    expect(r.tags).toHaveLength(1);
  });

  it('coerces an invalid status to "wa"', async () => {
    const scan = loadWith({ data: apiTextResponse({ status: 'maravilhoso', journey: {} }) });
    const r = await scan._aiVerify(channel);
    expect(r.status).toBe('wa');
  });

  it('fills journey defaults when the journey block is missing', async () => {
    const scan = loadWith({ data: apiTextResponse({ status: 'ok' }) });
    const r = await scan._aiVerify(channel);
    expect(r.journey).toEqual({
      stepsToCheckout: 0,
      priceVisible: false,
      requiresCEP: false,
      requiresLogin: false,
      ctaClarity: 3,
      friction: 3,
      estimatedTime: '—',
      offersPromo: false,
    });
  });

  it('defaults price to null and tags to an empty array on malformed fields', async () => {
    const scan = loadWith({ data: apiTextResponse({ status: 'ok', tags: 'not-an-array' }) });
    const r = await scan._aiVerify(channel);
    expect(r.price).toBeNull();
    expect(r.tags).toEqual([]);
  });

  it('coerces truthy/falsy journey flags to real booleans', async () => {
    const scan = loadWith({ data: apiTextResponse({ status: 'ok', journey: { requiresCEP: 1, priceVisible: 0 } }) });
    const r = await scan._aiVerify(channel);
    expect(r.journey.requiresCEP).toBe(true);
    expect(r.journey.priceVisible).toBe(false);
  });
});

describe('scan._aiVerify — error handling', () => {
  it('throws the API error message when the response is not ok', async () => {
    const scan = loadWith({ ok: false, status: 429, data: { error: { message: 'rate limited' } } });
    await expect(scan._aiVerify(channel)).rejects.toThrow('rate limited');
  });

  it('throws a generic HTTP error when no message is provided', async () => {
    const scan = loadWith({ ok: false, status: 500, data: {} });
    await expect(scan._aiVerify(channel)).rejects.toThrow('HTTP 500');
  });

  it('throws when the response carries no text content', async () => {
    const scan = loadWith({ data: { content: [] } });
    await expect(scan._aiVerify(channel)).rejects.toThrow('Resposta vazia da API');
  });

  it('throws when the text contains no JSON object', async () => {
    const scan = loadWith({ data: { content: [{ type: 'text', text: 'desculpe, não encontrei' }] } });
    await expect(scan._aiVerify(channel)).rejects.toThrow('JSON não encontrado na resposta');
  });
});
