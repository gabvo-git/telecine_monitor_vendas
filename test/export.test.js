import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './loadApp.js';

let app;
beforeEach(() => {
  app = loadApp().app; // boot runs state.init(), so results hold baselines
});

describe('exp._buildRows', () => {
  it('emits one row per channel across all groups', () => {
    const rows = app.exp._buildRows();
    expect(rows).toHaveLength(app.ALL_CHANNELS.length);
  });

  it('produces the full set of report columns', () => {
    const [row] = app.exp._buildRows();
    expect(Object.keys(row)).toEqual(expect.arrayContaining([
      'Grupo', 'Canal', 'Host', 'Tipo', 'URL de compra', 'Status', 'Fonte dado',
      'Health score', 'Oferta', 'Detalhe preço', 'Promoção ativa', 'Passos até checkout',
      'Tempo estimado', 'Preço visível', 'Exige CEP', 'Exige login', 'Clareza CTA (1-5)',
      'Atrito (1-5)', 'Situação', 'Motivo do status', 'Ação sugerida', 'Tags',
    ]));
  });

  it('labels the skipped channel as encerrado and shows baseline as the source', () => {
    const rows = app.exp._buildRows();
    const tim = rows.find((r) => r.Canal === 'TIM');
    expect(tim.Status).toBe('✗ Encerrado');
    expect(tim['Fonte dado']).not.toBe('Verificado ao vivo');
  });

  it('maps status codes to human labels and formats the health score', () => {
    const rows = app.exp._buildRows();
    const vitrine = rows.find((r) => r.Canal === 'Telecine Oficial');
    expect(vitrine.Status).toBe('✓ Funciona');
    expect(vitrine['Health score']).toMatch(/^\d+\/100$/);
    expect(vitrine.Oferta).toContain('R$');
  });

  it('reflects live-verified data once a channel result is replaced', () => {
    app.state.set('vitrine', {
      status: 'wa',
      price: { value: 'R$ 99,00', detail: 'novo', hasPromo: true },
      journey: { stepsToCheckout: 7, priceVisible: false, requiresCEP: true, requiresLogin: true, ctaClarity: 2, friction: 4 },
      situation: 'mudou', rationale: 'r', recommendation: 'rec', tags: [],
      _source: 'verified', source: 'agora',
    });
    const vitrine = app.exp._buildRows().find((r) => r.Canal === 'Telecine Oficial');
    expect(vitrine.Status).toBe('⚠ Atenção');
    expect(vitrine['Fonte dado']).toBe('Verificado ao vivo');
    expect(vitrine['Promoção ativa']).toBe('Sim');
    expect(vitrine['Exige CEP']).toBe('Sim');
  });
});
