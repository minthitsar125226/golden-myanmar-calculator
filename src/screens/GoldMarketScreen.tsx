import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, Clock3, RefreshCw, TrendingDown, TrendingUp, WifiOff } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';

type GoldQuote = {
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
};

type GoldApiResponse = {
  result?: number;
  message?: string;
  diagnostic?: string;
  warnings?: string[];
  data?: GoldQuote[] | { data?: GoldQuote[] };
};

const CACHE_KEY = 'gold-market-quotes-v1';
const REFRESH_INTERVAL_MS = 5 * 60_000;
const API_URL = import.meta.env.VITE_GOLD_MARKET_API_URL || 'https://gold-market-api.minthitsaraung06.workers.dev/api/market-prices/gold';

function readQuotes(payload: GoldApiResponse): GoldQuote[] {
  const data = Array.isArray(payload.data) ? payload.data : payload.data?.data;
  if (!Array.isArray(data)) throw new Error('ဈေးနှုန်းဒေတာ ပုံစံမမှန်ပါ။');
  return data.filter((item) =>
    item?.series?.code &&
    item?.quote?.recorded_at &&
    Number.isFinite(Number(item.quote.buy)) &&
    Number.isFinite(Number(item.quote.sell)),
  );
}

function formatPrice(value: string, currency: string): string {
  const digits = currency === 'USD' ? 2 : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value));
  return currency === 'USD' ? `$${formatted}` : `${formatted} ကျပ်`;
}

function formatChange(value?: string | null, currency = 'MMK'): string {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const amount = Number(value);
  if (amount === 0) return 'မပြောင်းလဲ';
  const formatted = formatPrice(String(Math.abs(amount)), currency);
  return `${amount > 0 ? '+' : '−'}${formatted}`;
}

function ChangeLabel({ value, currency }: { value?: string | null; currency: string }) {
  const amount = Number(value);
  if (value == null || !Number.isFinite(amount)) {
    return <span className="text-xs text-muted-foreground">ယခင်ဈေးနှုန်း မရရှိပါ</span>;
  }
  const Icon = amount > 0 ? TrendingUp : amount < 0 ? TrendingDown : Activity;
  const color = amount > 0 ? 'text-emerald-500' : amount < 0 ? 'text-destructive' : 'text-muted-foreground';
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${color}`}>
      <Icon size={14} /> {formatChange(value, currency)}
    </span>
  );
}

function loadCachedQuotes(): GoldQuote[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed as GoldQuote[] : [];
  } catch {
    return [];
  }
}

export function GoldMarketScreen() {
  const [quotes, setQuotes] = useState<GoldQuote[]>(loadCachedQuotes);
  const [loading, setLoading] = useState(quotes.length === 0);
  const [error, setError] = useState('');
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [providerWarnings, setProviderWarnings] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) {
        let failure: GoldApiResponse = {};
        try {
          failure = await response.clone().json() as GoldApiResponse;
        } catch {
          // Keep the HTTP status when the server does not return JSON.
        }
        if (response.status === 401 || response.status === 403) {
          throw new Error('ဈေးနှုန်းဝန်ဆောင်မှု ခွင့်ပြုချက်မရပါ။');
        }
        if (response.status === 429) throw new Error('တောင်းဆိုမှုများလွန်းနေပါသည်။ ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ။');
        const diagnostic = typeof failure.diagnostic === 'string' ? failure.diagnostic : '';
        const message = typeof failure.message === 'string' ? failure.message : '';
        const detail = diagnostic || message;
        throw new Error(detail
          ? `ဈေးနှုန်းရယူမရပါ (HTTP ${response.status}) — ${detail}`
          : `ဈေးနှုန်းရယူမရပါ (HTTP ${response.status})`);
      }
      const payload = await response.json() as GoldApiResponse;
      if (payload.result === 0) throw new Error(payload.message || 'ဈေးနှုန်းရယူမရပါ။');
      const nextQuotes = readQuotes(payload);
      if (nextQuotes.length === 0) throw new Error('လက်ရှိဈေးနှုန်းဒေတာ မရရှိသေးပါ။');
      setQuotes(nextQuotes);
      setError('');
      setProviderWarnings(Array.isArray(payload.warnings) ? payload.warnings : []);
      setLastChecked(new Date());
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(nextQuotes));
      } catch {
        // The live quote remains usable when device storage is unavailable.
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ဈေးနှုန်းရယူရာတွင် အမှားဖြစ်ပွားခဲ့သည်။');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const hasQuotes = quotes.length > 0;
  const newestTimestamp = quotes.reduce((latest, item) => {
    const time = new Date(item.quote.recorded_at).getTime();
    return Number.isFinite(time) && time > latest ? time : latest;
  }, 0);
  const displayedTimestamp = newestTimestamp ? new Date(newestTimestamp) : null;
  const providerStale = quotes.some((item) => item.stale);

  return (
    <main className="px-4 pb-28 pt-3 space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">ပြည်တွင်း / ကမ္ဘာ့ဈေးကွက်</p>
          <h1 className="text-xl font-bold text-primary">ရွှေဈေးနှုန်း Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="ဈေးနှုန်း ပြန်လည်ရယူရန်"
          className="inline-flex items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm text-primary disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          ပြန်စစ်မည်
        </button>
      </header>

      <section className="rounded-xl border border-primary/20 bg-card p-3 space-y-2" aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">ဈေးကွက်ဒေတာ အခြေအနေ</span>
          <span className={`text-xs font-medium ${error ? 'text-amber-500' : 'text-emerald-500'}`}>
            {error ? 'ဒေတာအသစ် မရရှိသေးပါ' : hasQuotes ? 'ဒေတာ ရရှိထားသည်' : 'ချိတ်ဆက်နေသည်'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock3 size={14} />
          <span>ဈေးနှုန်းအချိန် — {displayedTimestamp ? displayedTimestamp.toLocaleString('my-MM') : 'မရရှိသေးပါ'}</span>
        </div>
        {lastChecked && (
          <p className="text-[11px] text-muted-foreground">နောက်ဆုံး စစ်ဆေးချိန် — {lastChecked.toLocaleTimeString('my-MM')}</p>
        )}
        {providerWarnings.map((warning) => (
          <p key={warning} className="text-xs text-amber-500">{warning}</p>
        ))}
        {providerStale && (
          <p className="text-xs text-amber-500">သတိပြုရန် — ရင်းမြစ်မှရရှိသော ဈေးနှုန်းသည် နောက်ဆုံးအချိန်နှင့် မကိုက်ညီနိုင်ပါ။</p>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2" role="status">
          <div className="flex items-start gap-2 text-sm text-amber-500">
            {hasQuotes ? <AlertCircle size={17} className="mt-0.5 shrink-0" /> : <WifiOff size={17} className="mt-0.5 shrink-0" />}
            <span>{error}</span>
          </div>
          {hasQuotes && <p className="text-xs text-muted-foreground">စက်ထဲတွင် သိမ်းထားသော နောက်ဆုံးရဈေးနှုန်းကို ပြသထားပါသည်။ ဈေးနှုန်းဟောင်းဖြစ်နိုင်သည်။</p>}
          {!hasQuotes && <p className="text-xs text-muted-foreground">ဈေးနှုန်းဝန်ဆောင်မှု ချိတ်ဆက်ပြီးမှ ဈေးနှုန်းများ ပြသနိုင်ပါမည်။</p>}
        </div>
      )}

      {loading && !hasQuotes && (
        <div className="rounded-xl bg-card p-8 text-center text-sm text-muted-foreground">
          <RefreshCw size={22} className="mx-auto mb-3 animate-spin text-primary" />
          ရွှေဈေးနှုန်း ရယူနေပါသည်...
        </div>
      )}

      {!loading && !hasQuotes && !error && (
        <div className="rounded-xl bg-card p-6 text-center text-sm text-muted-foreground">
          ဈေးနှုန်းဒေတာ မရရှိသေးပါ။
        </div>
      )}

      {hasQuotes && (
        <section className="space-y-3">
          {quotes.map((item) => {
            const currency = item.series.quote_currency || 'MMK';
            const isInternational = item.series.code === 'XAU/USD';
            return (
              <article key={item.series.code} className="rounded-xl border border-primary/20 bg-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-foreground">{item.series.name?.my || item.series.name?.en || item.series.code}</h2>
                    {isInternational && <p className="text-[10px] text-muted-foreground">Spot Gold · USD / Troy Ounce</p>}
                  </div>
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] text-primary">
                    {isInternational ? 'Troy Ounce' : 'တစ်ကျပ်သား'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground mb-1">{isInternational ? 'Bid · အဝယ်ဈေး' : 'အဝယ်ဈေး'}</p>
                    <p className="text-lg font-bold font-mono text-emerald-500 break-all">{formatPrice(item.quote.buy, currency)}</p>
                    <ChangeLabel value={item.quote.buy_change} currency={currency} />
                  </div>
                  <div className="min-w-0 border-l border-border pl-3">
                    <p className="text-xs text-muted-foreground mb-1">{isInternational ? 'Ask · အရောင်းဈေး' : 'အရောင်းဈေး'}</p>
                    <p className="text-lg font-bold font-mono text-primary break-all">{formatPrice(item.quote.sell, currency)}</p>
                    <ChangeLabel value={item.quote.sell_change} currency={currency} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-[10px] text-muted-foreground">
                  <span>ရင်းမြစ်: {item.quote.source || 'ဈေးကွက်ဒေတာ'}</span>
                  <span>{new Date(item.quote.recorded_at).toLocaleTimeString('my-MM')}</span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        အသိပေးချက် — ဤဈေးနှုန်းများသည် ရည်ညွှန်းဈေးနှုန်းများသာ ဖြစ်ပြီး ဆိုင်အလိုက် အမှန်တကယ် အဝယ်/အရောင်းဈေး ကွာခြားနိုင်ပါသည်။ အရောင်းအဝယ်မပြုမီ သက်ဆိုင်ရာဆိုင်တွင် ထပ်မံအတည်ပြုပါ။
      </p>
      <p className="text-center text-[11px] text-muted-foreground">
        Data by <a href="https://setlive.myanmarnode.com" target="_blank" rel="noreferrer" className="text-primary underline">SetLive</a>
        {' · '}
        <a href="https://www.goldapi.net" target="_blank" rel="noreferrer" className="text-primary underline">GoldAPI.net</a>
      </p>
      <AppFooter />
    </main>
  );
}
