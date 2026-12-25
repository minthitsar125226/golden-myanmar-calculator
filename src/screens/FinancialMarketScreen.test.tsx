import { describe, expect, it } from 'vitest';
import { isFreshBiquote } from './FinancialMarketScreen';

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
