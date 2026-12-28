import { describe, expect, it } from 'vitest';
import { getBiquoteAgeSeconds, getCurrencyFlag, isFreshBiquote, isValidFxPayload, isValidGoldQuote, normalizeDecimalInput } from './FinancialMarketScreen';

const NOW = Date.parse('2026-12-25T12:00:00.000Z');
function tick(overrides: Record<string, unknown> = {}) {
  return {
    symbol: 'XAGUSD',
    bid: 70,
    ask: 70.1,
    timestamp: new Date(NOW - 60_000).toISOString(),
    marketState: 'open',
    stale: false,
    ...overrides,
  };
}

describe('isFreshBiquote', () => {
  it('accepts a valid open quote within five minutes', () => {
    expect(isFreshBiquote(tick(), NOW)).toBe(true);
  });

  it('rejects a future timestamp even when the provider reports a low quote age', () => {
    expect(isFreshBiquote(tick({ timestamp: new Date(NOW + 60_000).toISOString(), quoteAgeSeconds: 0 }), NOW)).toBe(false);
  });

  it('rejects a negative provider-reported quote age', () => {
    expect(isFreshBiquote(tick({ quoteAgeSeconds: -1 }), NOW)).toBe(false);
  });

  it('rejects provider age that contradicts an old timestamp', () => {
    expect(isFreshBiquote(tick({ timestamp: new Date(NOW - 600_000).toISOString(), quoteAgeSeconds: 0 }), NOW)).toBe(false);
  });

  it('rejects quotes older than five minutes', () => {
    expect(isFreshBiquote(tick({ timestamp: new Date(NOW - 301_000).toISOString() }), NOW)).toBe(false);
  });

  it('does not mark closed or upstream-stale quotes as fresh', () => {
    expect(isFreshBiquote(tick({ marketState: 'closed' }), NOW)).toBe(false);
    expect(isFreshBiquote(tick({ stale: true }), NOW)).toBe(false);
  });
});


describe('financial feed payload validation', () => {
  const fxPayload = (overrides: Record<string, unknown> = {}) => ({
    source: 'SetLive',
    source_url: 'https://example.test',
    updated_at: new Date(NOW - 30_000).toISOString(),
    currencies: [{
      code: 'USD', name: 'US Dollar', buy: 3500, sell: 3550,
      buy_change: null, sell_change: null,
      recorded_at: new Date(NOW - 30_000).toISOString(),
      source: 'SetLive', stale: false, quote_currency: 'MMK',
    }],
    ...overrides,
  });

  const goldQuote = (overrides: Record<string, unknown> = {}) => ({
    series: { code: 'XAU/USD' },
    quote: {
      recorded_at: new Date(NOW - 30_000).toISOString(),
      buy: '4300.25', sell: '4301.25', source: 'GoldAPI.net',
    },
    ...overrides,
  });

  it('accepts a structurally valid FX payload', () => {
    expect(isValidFxPayload(fxPayload(), NOW)).toBe(true);
  });

  it('rejects future-dated FX payloads and currency quotes', () => {
    expect(isValidFxPayload(fxPayload({ updated_at: new Date(NOW + 60_000).toISOString() }), NOW)).toBe(false);
    const payload = fxPayload();
    (payload.currencies as Array<Record<string, unknown>>)[0].recorded_at = new Date(NOW + 60_000).toISOString();
    expect(isValidFxPayload(payload, NOW)).toBe(false);
  });

  it('rejects invalid FX prices, currency codes, and empty feeds', () => {
    for (const changes of [{ buy: 0 }, { sell: 3499 }, { buy: Number.NaN }, { code: 'US' }]) {
      const payload = fxPayload();
      Object.assign((payload.currencies as Array<Record<string, unknown>>)[0], changes);
      expect(isValidFxPayload(payload, NOW)).toBe(false);
    }
    expect(isValidFxPayload(fxPayload({ currencies: [] }), NOW)).toBe(false);
  });

  it('accepts a valid XAU/USD quote', () => {
    expect(isValidGoldQuote(goldQuote(), NOW)).toBe(true);
  });

  it('rejects future-dated or invalid XAU/USD quotes', () => {
    expect(isValidGoldQuote(goldQuote({ quote: { recorded_at: new Date(NOW + 60_000).toISOString(), buy: '4300', sell: '4301' } }), NOW)).toBe(false);
    expect(isValidGoldQuote(goldQuote({ quote: { recorded_at: new Date(NOW - 30_000).toISOString(), buy: 'NaN', sell: '4301' } }), NOW)).toBe(false);
    expect(isValidGoldQuote(goldQuote({ quote: { recorded_at: new Date(NOW - 30_000).toISOString(), buy: '4302', sell: '4301' } }), NOW)).toBe(false);
  });
});

describe('normalizeDecimalInput', () => {
  it('removes non-numeric characters', () => {
    expect(normalizeDecimalInput('MMK 12a3')).toBe('123');
  });

  it('preserves a single decimal separator', () => {
    expect(normalizeDecimalInput('12.34')).toBe('12.34');
    expect(normalizeDecimalInput('.75')).toBe('.75');
  });

  it('collapses additional decimal separators without losing digits', () => {
    expect(normalizeDecimalInput('1.2.3.4')).toBe('1.234');
  });
});

describe('getBiquoteAgeSeconds', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');

  it('uses provider age when it is valid and non-negative', () => {
    expect(getBiquoteAgeSeconds({
      symbol: 'XAUUSD', bid: 1, ask: 2,
      timestamp: new Date(now - 10_000).toISOString(),
      quoteAgeSeconds: 7,
    }, now)).toBe(7);
  });

  it('returns unknown for future timestamps or negative provider ages', () => {
    expect(getBiquoteAgeSeconds({
      symbol: 'XAUUSD', bid: 1, ask: 2,
      timestamp: new Date(now + 1_000).toISOString(),
    }, now)).toBeNull();
    expect(getBiquoteAgeSeconds({
      symbol: 'XAUUSD', bid: 1, ask: 2,
      timestamp: new Date(now - 1_000).toISOString(),
      quoteAgeSeconds: -1,
    }, now)).toBeNull();
  });
});


describe('getCurrencyFlag', () => {
  it('returns matching national or regional flags for common currencies', () => {
    expect(getCurrencyFlag('USD')).toBe('🇺🇸');
    expect(getCurrencyFlag('MMK')).toBe('🇲🇲');
    expect(getCurrencyFlag('EUR')).toBe('🇪🇺');
  });

  it('normalizes lowercase currency codes and falls back for unknown codes', () => {
    expect(getCurrencyFlag('gbp')).toBe('🇬🇧');
    expect(getCurrencyFlag('XYZ')).toBe('🌐');
  });
});
