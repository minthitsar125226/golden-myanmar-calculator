import { describe, expect, it } from 'vitest';
import { getGoldQuoteCurrency, normalizeGoldMarketQuotes } from './goldMarketQuotes';

const NOW = Date.parse('2026-12-16T12:00:00.000Z');
function quote(overrides: Record<string, unknown> = {}) {
  return {
    series: { code: 'MM-16PAE', quote_currency: 'MMK', name: { my: 'ပြည်တွင်းရွှေ' } },
    quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: '8000000', sell: '8100000', source: 'SetLive' },
    ...overrides,
  };
}

describe('normalizeGoldMarketQuotes', () => {
  it('keeps valid fresh domestic quotes', () => {
    const result = normalizeGoldMarketQuotes([quote()], NOW);
    expect(result).toHaveLength(1);
    expect(result[0].stale).toBe(false);
    expect(result[0].quote.buy).toBe('8000000');
  });

  it('marks domestic quotes older than six hours stale', () => {
    const result = normalizeGoldMarketQuotes([quote({
      quote: { recorded_at: '2026-12-16T05:00:00.000Z', buy: '8000000', sell: '8100000' },
    })], NOW);
    expect(result[0].stale).toBe(true);
  });

  it('uses USD and a 24-hour freshness window for XAU/USD', () => {
    const result = normalizeGoldMarketQuotes([quote({
      series: { code: 'XAU/USD', quote_currency: 'USD' },
      quote: { recorded_at: '2026-12-15T20:00:00.000Z', buy: '4300', sell: '4310' },
    })], NOW);
    expect(result).toHaveLength(1);
    expect(result[0].stale).toBe(false);
    expect(getGoldQuoteCurrency('XAU/USD')).toBe('USD');
  });

  it('rejects zero, negative, inverted and non-numeric prices', () => {
    const rows = [
      quote({ quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: '0', sell: '1' } }),
      quote({ quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: '-1', sell: '1' } }),
      quote({ quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: '2', sell: '1' } }),
      quote({ quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: 'bad', sell: '3' } }),
    ];
    expect(normalizeGoldMarketQuotes(rows, NOW)).toHaveLength(0);
  });

  it('rejects invalid timestamps, excessive future timestamps and currency mismatch', () => {
    const rows = [
      quote({ quote: { recorded_at: 'invalid', buy: '1', sell: '2' } }),
      quote({ quote: { recorded_at: '2026-12-16T13:00:00.000Z', buy: '1', sell: '2' } }),
      quote({ series: { code: 'XAU/USD', quote_currency: 'MMK' } }),
    ];
    expect(normalizeGoldMarketQuotes(rows, NOW)).toHaveLength(0);
  });

  it('preserves an upstream stale flag and valid change values', () => {
    const result = normalizeGoldMarketQuotes([quote({
      stale: true,
      quote: { recorded_at: '2026-12-16T11:00:00.000Z', buy: '8', sell: '9', buy_change: '-1', sell_change: '0' },
    })], NOW);
    expect(result[0].stale).toBe(true);
    expect(result[0].quote.buy_change).toBe('-1');
  });
});
