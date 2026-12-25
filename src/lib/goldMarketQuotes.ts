export interface GoldMarketQuote {
  series: {
    code: string;
    name?: { my?: string; en?: string };
    unit?: string;
    quote_currency?: string;
  };
  quote: {
    recorded_at: string;
    date?: string;
    buy: string;
    buy_change?: string | null;
    sell: string;
    sell_change?: string | null;
    source?: string;
  };
  stale?: boolean;
}

const DOMESTIC_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const INTERNATIONAL_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const ALLOWED_FUTURE_SKEW_MS = 5 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validChange(value: unknown): boolean {
  return value == null || ((typeof value === 'string' || typeof value === 'number') && Number.isFinite(Number(value)));
}

export function normalizeGoldMarketQuotes(data: unknown, now = Date.now()): GoldMarketQuote[] {
  if (!Array.isArray(data) || !Number.isFinite(now)) return [];

  return data.flatMap((candidate): GoldMarketQuote[] => {
    if (!isRecord(candidate) || !isRecord(candidate.series) || !isRecord(candidate.quote)) return [];
    const series = candidate.series;
    const quote = candidate.quote;
    const code = typeof series.code === 'string' ? series.code.trim() : '';
    const recordedAt = typeof quote.recorded_at === 'string' ? quote.recorded_at : '';
    const timestamp = Date.parse(recordedAt);
    const buy = Number(quote.buy);
    const sell = Number(quote.sell);
    const expectedCurrency = code === 'XAU/USD' ? 'USD' : 'MMK';
    const currency = typeof series.quote_currency === 'string' ? series.quote_currency : expectedCurrency;

    if (!code || !Number.isFinite(timestamp) || timestamp > now + ALLOWED_FUTURE_SKEW_MS) return [];
    if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0 || buy > sell) return [];
    if (currency !== expectedCurrency) return [];
    if (!validChange(quote.buy_change) || !validChange(quote.sell_change)) return [];

    const maxAge = code === 'XAU/USD' ? INTERNATIONAL_MAX_AGE_MS : DOMESTIC_MAX_AGE_MS;
    const ageStale = now - timestamp > maxAge;
    const name = isRecord(series.name) ? {
      my: typeof series.name.my === 'string' ? series.name.my : undefined,
      en: typeof series.name.en === 'string' ? series.name.en : undefined,
    } : undefined;

    return [{
      series: {
        code,
        ...(name ? { name } : {}),
        ...(typeof series.unit === 'string' ? { unit: series.unit } : {}),
        quote_currency: currency,
      },
      quote: {
        recorded_at: recordedAt,
        ...(typeof quote.date === 'string' ? { date: quote.date } : {}),
        buy: String(buy),
        sell: String(sell),
        ...(quote.buy_change == null ? {} : { buy_change: String(quote.buy_change) }),
        ...(quote.sell_change == null ? {} : { sell_change: String(quote.sell_change) }),
        ...(typeof quote.source === 'string' ? { source: quote.source } : {}),
      },
      stale: candidate.stale === true || ageStale,
    }];
  });
}

export function getGoldQuoteCurrency(code: string, currency?: string): string {
  return currency || (code === 'XAU/USD' ? 'USD' : 'MMK');
}
