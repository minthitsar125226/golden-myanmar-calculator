import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Coins, RefreshCw, TrendingUp, Wallet, WifiOff } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';

type Currency = { code: string; name: string; buy: number; sell: number; buy_change: number | null; sell_change: number | null; recorded_at: string; source: string; stale: boolean; quote_currency: string };
type FxPayload = { source: string; source_url: string; updated_at: string; currencies: Currency[] };
type GoldQuote = { series: { code: string }; quote: { recorded_at: string; timestamp_basis?: 'provider' | 'retrieved_at'; buy: string; sell: string; source?: string }; stale?: boolean };
type GoldPayload = { data?: GoldQuote[] | { data?: GoldQuote[] }; updated_at?: string; warnings?: string[] };

const API_BASE = (import.meta.env.VITE_GOLD_MARKET_API_URL || 'https://gold-market-api.minthitsaraung06.workers.dev/api/market-prices/gold').replace(/\/api\/market-prices\/gold\/?$/, '');
const FX_URL = API_BASE + '/api/financial-market/currencies';
const GOLD_URL = API_BASE + '/api/market-prices/gold';
const fmt = (n: number, d = 2) => new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

/** Currency-to-country/region flag for the FX UI; unknown codes get a neutral globe. */
export function getCurrencyFlag(code: string): string {
  const flags: Record<string, string> = {
    USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', CNY: '🇨🇳',
    THB: '🇹🇭', SGD: '🇸🇬', MYR: '🇲🇾', INR: '🇮🇳', KRW: '🇰🇷',
    AUD: '🇦🇺', CAD: '🇨🇦', CHF: '🇨🇭', HKD: '🇭🇰', IDR: '🇮🇩',
    VND: '🇻🇳', AED: '🇦🇪', SAR: '🇸🇦', NZD: '🇳🇿', BDT: '🇧🇩',
    PKR: '🇵🇰', PHP: '🇵🇭', LKR: '🇱🇰', NPR: '🇳🇵', RUB: '🇷🇺',
    BRL: '🇧🇷', ZAR: '🇿🇦', TRY: '🇹🇷', KWD: '🇰🇼', QAR: '🇶🇦',
    MMK: '🇲🇲', TWD: '🇹🇼', SEK: '🇸🇪', NOK: '🇳🇴', DKK: '🇩🇰',
    PLN: '🇵🇱', CZK: '🇨🇿', HUF: '🇭🇺', MXN: '🇲🇽',
  };
  return flags[code.toUpperCase()] || '🌐';
}
type BiquoteTick = { symbol: string; description?: string; bid: number; ask: number; timestamp: string; source?: string; marketState?: string; stale?: boolean; quoteAgeSeconds?: number };
type GlobalMarketQuote = { symbol: string; label: string; tick: BiquoteTick | null; error?: string };

/** A broker quote is fresh only when its timestamp and age are both valid and non-negative. */
export function isFreshBiquote(tick: BiquoteTick | null, now = Date.now()): boolean {
  if (!tick || tick.stale || tick.marketState !== 'open') return false;
  const timestamp = Date.parse(tick.timestamp || '');
  const timestampAgeSeconds = (now - timestamp) / 1000;
  const reportedAgeSeconds = tick.quoteAgeSeconds;
  return Number.isFinite(timestamp) && timestampAgeSeconds >= 0 && timestampAgeSeconds <= 300 &&
    (reportedAgeSeconds === undefined || (Number.isFinite(reportedAgeSeconds) && reportedAgeSeconds >= 0 && reportedAgeSeconds <= 300));
}

/** Return a trustworthy non-negative quote age; null means unknown/contradictory. */
export function getBiquoteAgeSeconds(tick: BiquoteTick | null, now = Date.now()): number | null {
  if (!tick) return null;
  const timestamp = Date.parse(tick.timestamp || '');
  const timestampAgeSeconds = (now - timestamp) / 1000;
  if (!Number.isFinite(timestamp) || timestampAgeSeconds < 0) return null;
  if (tick.quoteAgeSeconds !== undefined) {
    if (!Number.isFinite(tick.quoteAgeSeconds) || tick.quoteAgeSeconds < 0) return null;
    return Math.floor(tick.quoteAgeSeconds);
  }
  return Math.floor(timestampAgeSeconds);
}
const BIQUOTE_SYMBOLS = [
  { symbol: 'XAGUSD', label: 'Silver · XAG/USD' },
  { symbol: 'XPTUSD', label: 'Platinum · XPT/USD' },
  { symbol: 'XPDUSD', label: 'Palladium · XPD/USD' },
  { symbol: 'UKOIL', label: 'Brent Crude · UKOIL' },
  { symbol: 'USOIL', label: 'WTI Crude · USOIL' },
  { symbol: 'EURUSD', label: 'EUR/USD' },
  { symbol: 'GBPUSD', label: 'GBP/USD' },
  { symbol: 'USDJPY', label: 'USD/JPY' },
];
async function fetchBiquoteMarkets(): Promise<GlobalMarketQuote[]> {
  return Promise.all(BIQUOTE_SYMBOLS.map(async item => {
    try {
      const response = await fetch(`https://biquote.io/api/${item.symbol}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const tick = await response.json() as BiquoteTick;
      const bid = Number(tick.bid), ask = Number(tick.ask);
      const timestamp = Date.parse(tick.timestamp || '');
      if (tick.symbol?.toUpperCase() !== item.symbol || !Number.isFinite(bid) || bid <= 0 || !Number.isFinite(ask) || ask < bid || !Number.isFinite(timestamp)) {
        throw new Error('Bid/Ask သို့မဟုတ် provider timestamp မပြည့်စုံပါ။');
      }
      return { ...item, tick: { ...tick, bid, ask } };
    } catch (error) {
      return { ...item, tick: null, error: error instanceof Error ? error.message : 'Quote မရရှိပါ။' };
    }
  }));
}

/** Reject malformed, non-positive, or future-dated FX feed data before it reaches the UI/cache. */
export function isValidFxPayload(value: unknown, now = Date.now()): value is FxPayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Partial<FxPayload>;
  const updatedAt = Date.parse(payload.updated_at || '');
  if (!Number.isFinite(updatedAt) || updatedAt > now || !Array.isArray(payload.currencies) || payload.currencies.length === 0) return false;
  return payload.currencies.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const c = item as Currency;
    const recordedAt = Date.parse(c.recorded_at || '');
    return /^[A-Z]{3}$/.test(c.code) && typeof c.name === 'string' && c.name.trim().length > 0 &&
      Number.isFinite(c.buy) && c.buy > 0 && Number.isFinite(c.sell) && c.sell >= c.buy &&
      Number.isFinite(recordedAt) && recordedAt <= now &&
      (c.buy_change === null || Number.isFinite(c.buy_change)) &&
      (c.sell_change === null || Number.isFinite(c.sell_change)) &&
      typeof c.source === 'string' && typeof c.stale === 'boolean' && c.quote_currency === 'MMK';
  });
}

/** Keep numeric input usable while allowing at most one decimal separator. */
export function normalizeDecimalInput(value: string): string {
  const sanitized = value.replace(/[^0-9.]/g, '');
  const decimalIndex = sanitized.indexOf('.');
  if (decimalIndex < 0) return sanitized;
  return sanitized.slice(0, decimalIndex + 1) + sanitized.slice(decimalIndex + 1).replace(/\./g, '');
}

/** Validate a world-gold quote before displaying or persisting it. */
export function isValidGoldQuote(value: unknown, now = Date.now()): value is GoldQuote {
  if (!value || typeof value !== 'object') return false;
  const q = value as GoldQuote;
  const recordedAt = Date.parse(q.quote?.recorded_at || '');
  const buy = Number(q.quote?.buy), sell = Number(q.quote?.sell);
  return q.series?.code === 'XAU/USD' && Number.isFinite(recordedAt) && recordedAt <= now &&
    Number.isFinite(buy) && buy > 0 && Number.isFinite(sell) && sell >= buy;
}

function cache<T>(key: string, validate: (value: unknown) => value is T): T | null {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const value: unknown = JSON.parse(stored);
    return validate(value) ? value : null;
  } catch { return null; }
}

export function FinancialMarketScreen() {
  const [fx, setFx] = useState<FxPayload | null>(() => cache<FxPayload>('financial-market-live-fx-v2', isValidFxPayload));
  const [gold, setGold] = useState<GoldQuote | null>(() => cache<GoldQuote>('financial-market-gold-v1', isValidGoldQuote));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [goldError, setGoldError] = useState('');
  const [amount, setAmount] = useState('1');
  const [currency, setCurrency] = useState('USD');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [globalQuotes, setGlobalQuotes] = useState<GlobalMarketQuote[]>([]);
  const [globalCheckedAt, setGlobalCheckedAt] = useState<Date | null>(null);
  const refreshSequence = useRef(0);
  const globalRefreshSequence = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++refreshSequence.current;
    setLoading(true); setError('');
    const results = await Promise.allSettled([
      fetch(FX_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('SetLive currency API HTTP ' + r.status); return await r.json() as FxPayload; }),
      fetch(GOLD_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('GoldAPI HTTP ' + r.status); return await r.json() as GoldPayload; }),
    ]);
    if (requestId !== refreshSequence.current) return;
    const f = results[0];
    if (f.status === 'fulfilled' && isValidFxPayload(f.value)) {
      setFx(f.value);
      try { localStorage.setItem('financial-market-live-fx-v2', JSON.stringify(f.value)); } catch { /* optional cache */ }
    } else setError(f.status === 'rejected' ? String(f.reason) : 'ပြင်ပဈေးကွက် FX ဒေတာပုံစံ မမှန်ပါ။');
    const g = results[1];
    if (g.status === 'fulfilled') {
      const rows = Array.isArray(g.value.data) ? g.value.data : g.value.data?.data;
      const candidate = rows?.find(x => x.series?.code === 'XAU/USD') || null;
      const q = isValidGoldQuote(candidate) ? candidate : null;
      if (q) {
        setGold(q); setGoldError('');
        try { localStorage.setItem('financial-market-gold-v1', JSON.stringify(q)); } catch { /* optional cache */ }
      } else {
        // Keep the last-known-good quote visible; never replace it with an invalid/empty feed.
        setGoldError('XAU/USD ကမ္ဘာ့ရွှေဈေး feed အသစ် မမှန်ကန်ပါ။ ယခင် valid quote ကို ဆက်ပြသထားသည်။');
      }
    } else setGoldError(g.reason instanceof Error ? g.reason.message : 'ကမ္ဘာ့ရွှေဈေး မရရှိပါ။');
    setCheckedAt(new Date());
    if (requestId === refreshSequence.current) setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 5 * 60_000);
    return () => { window.clearInterval(id); refreshSequence.current += 1; };
  }, [refresh]);


  const refreshGlobal = useCallback(async () => {
    const requestId = ++globalRefreshSequence.current;
    const quotes = await fetchBiquoteMarkets();
    if (requestId !== globalRefreshSequence.current) return;
    setGlobalQuotes(quotes);
    setGlobalCheckedAt(new Date());
  }, []);

  useEffect(() => {
    void refreshGlobal();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshGlobal();
    }, 60_000);
    return () => { window.clearInterval(id); globalRefreshSequence.current += 1; };
  }, [refreshGlobal]);

  const selected = fx?.currencies.find(x => x.code === currency);
  const converted = useMemo(() => Number.isFinite(Number(amount)) && Number(amount) >= 0 && selected ? Number(amount) * selected.buy : null, [amount, selected]);
  const fxAge = fx?.updated_at ? Date.now() - Date.parse(fx.updated_at) : 0;
  const fxStale = !fx || !Number.isFinite(fxAge) || fxAge < 0 || fxAge > 30 * 60_000 || fx.currencies.some(x => x.stale);
  const goldAge = gold?.quote.recorded_at ? Date.now() - Date.parse(gold.quote.recorded_at) : Number.POSITIVE_INFINITY;
  const goldStale = !gold || Boolean(gold.stale) || !Number.isFinite(goldAge) || goldAge < 0 || goldAge > 6 * 60 * 60_000;
  const currencies = fx?.currencies ?? [];

  return <main className="px-4 pb-28 pt-3 space-y-4">
    <header className="flex items-center justify-between gap-3">
      <div><p className="text-xs text-muted-foreground">Market data · Source အလိုက် ခွဲပြထားသည်</p><h1 className="text-xl font-bold text-primary">Financial Market</h1><p className="text-xs text-muted-foreground">Global Spot · Broker CFD · Myanmar FX Reference</p></div>
      <button onClick={() => { void refresh(); void refreshGlobal(); }} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm text-primary disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>ပြန်စစ်မည်</button>
    </header>

    <section className="rounded-xl border border-primary/20 bg-card p-3 space-y-2">
      <div className="flex justify-between text-xs"><span className="text-muted-foreground">ဈေးကွက်ဒေတာအခြေအနေ</span><span className={error || goldError ? 'text-amber-500' : 'text-emerald-500'}>{error || goldError ? 'Feed အချို့ မရရှိ' : goldStale || fxStale ? 'ဒေတာဟောင်းနိုင်သည်' : 'API ဒေတာရရှိ'}</span></div>
      <p className="text-xs text-muted-foreground">App မှ API စစ်ဆေးချိန် — {checkedAt ? checkedAt.toLocaleString('my-MM') : '—'}</p>
      {error && <p className="text-xs text-amber-500 flex gap-2"><WifiOff size={14}/>{error}</p>}
      {fxStale && fx && <p className="text-xs text-amber-500">FX quote အချို့ ဟောင်းနေနိုင်သည်။ Quote တစ်ခုချင်းစီ၏ အချိန်ကို စစ်ဆေးပါ။</p>}
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><Wallet size={18} className="text-primary"/><h2 className="font-semibold">မြန်မာ့ FX Reference Data</h2></div>
      <article className="rounded-xl border border-primary/25 bg-card p-4 space-y-2">
        <p className="text-xs text-muted-foreground">USD / MMK · SetLive Reference Buy / Sell</p>
        <p className="text-[10px] text-amber-500">Reference / indicative feed သာဖြစ်ပြီး အတည်ပြုထားသော Dealer သို့မဟုတ် ပြင်ပဈေးကွက်ပေါက်ဈေး မဟုတ်ပါ။</p>
        {(() => { const usd = currencies.find(x => x.code === 'USD'); return usd ? <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">အဝယ်ဈေး · Buy</p><p className="text-2xl font-bold font-mono text-emerald-500">{fmt(usd.buy, 2)}</p></div><div><p className="text-xs text-muted-foreground">အရောင်းဈေး · Sell</p><p className="text-2xl font-bold font-mono text-primary">{fmt(usd.sell, 2)}</p></div><p className="col-span-2 text-[10px] text-muted-foreground">Source: {usd.source} · {new Date(usd.recorded_at).toLocaleString('my-MM')} {usd.stale ? '· STALE' : '· Feed quote'}</p></div> : <p className="text-sm text-amber-500">{error || 'USD/MMK Reference quote မရရှိသေးပါ။'}</p>; })()}
        <p className="text-[10px] text-amber-500">SetLive Reference Feed ဖြစ်သည်။ လက်တွေ့ Dealer အဝယ်/အရောင်းဈေးအဖြစ် မယူဆပါနှင့်။</p>
      </article>
    </section>

    <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-3">
      <div className="flex items-center gap-2"><Coins size={18} className="text-primary"/><h2 className="font-semibold">FX Reference Converter</h2></div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground space-y-1"><span className="flex items-center gap-2"><span className="inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-lg">{getCurrencyFlag(currency)}</span>ငွေကြေး</span><select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full rounded-lg border border-border bg-background p-2 text-foreground">{currencies.map(x => <option key={x.code} value={x.code}>{getCurrencyFlag(x.code)} {x.code} · {x.name}</option>)}</select></label>
        <label className="text-xs text-muted-foreground space-y-1">ပမာဏ<input inputMode="decimal" value={amount} onChange={e => setAmount(normalizeDecimalInput(e.target.value))} className="w-full rounded-lg border border-border bg-background p-2 text-foreground font-mono" placeholder="1"/></label>
      </div>
      <div className="rounded-lg bg-primary/10 p-3"><p className="text-xs text-muted-foreground">ငွေလဲဆိုင်က သင့်ထံမှ ဝယ်ယူသည့်နှုန်း (Buy) ဖြင့် MMK တန်ဖိုး</p><p className="text-2xl font-bold text-primary font-mono">{converted === null ? '—' : fmt(converted) + ' ကျပ်'}</p><p className="text-[10px] text-muted-foreground">၁ {currency} = {selected ? fmt(selected.buy, 4) : '—'} MMK</p></div>
    </section>

    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">ပြင်ပဈေးကွက် ငွေကြေးများ</h2><span className="text-[10px] text-muted-foreground">{currencies.length} pairs</span></div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-border px-3 py-2 text-[10px] text-muted-foreground"><span>Currency</span><span>Ref. Buy · MMK</span><span>Ref. Sell · MMK</span></div>
        {currencies.map(x => <button key={x.code} onClick={() => { setCurrency(x.code); setAmount('1'); }} className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-border/60 px-3 py-2.5 text-left last:border-0 hover:bg-primary/5"><span className="flex min-w-0 items-center gap-2"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-xl shadow-sm">{getCurrencyFlag(x.code)}</span><span className="min-w-0"><strong className="text-sm">{x.code}</strong><span className="block truncate text-[10px] text-muted-foreground">{x.name}</span><span className="block text-[9px] text-muted-foreground">{new Date(x.recorded_at).toLocaleTimeString('my-MM')}</span></span></span><span className="font-mono text-xs text-emerald-500 tabular-nums">{fmt(x.buy, 2)}</span><span className="font-mono text-xs text-primary tabular-nums">{fmt(x.sell, 2)}</span></button>)}
        {!currencies.length && <p className="p-4 text-center text-sm text-muted-foreground">FX Reference Feed ကို ရယူနေပါသည်.</p>}
      </div>
      <p className="text-[10px] text-muted-foreground">Source: SetLive · Reference data only; not verified dealer quotes.</p>
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><TrendingUp size={18} className="text-primary"/><h2 className="font-semibold">ကမ္ဘာ့ Spot ဈေးကွက်</h2></div>
      <article className="rounded-xl border border-primary/20 bg-card p-4 space-y-2">
        <div className="flex items-center justify-between"><div><p className="font-semibold">XAU/USD · ကမ္ဘာ့ရွှေ Spot</p><p className="text-[10px] text-muted-foreground">USD / Troy Ounce · GoldAPI.net</p></div><Activity size={18} className="text-primary"/></div>
        {gold ? <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">Bid · အဝယ်</p><p className="font-mono text-lg font-bold text-emerald-500">$ {fmt(Number(gold.quote.buy))}</p></div><div><p className="text-xs text-muted-foreground">Ask · အရောင်း</p><p className="font-mono text-lg font-bold text-primary">$ {fmt(Number(gold.quote.sell))}</p></div></div> : <p className="text-sm text-amber-500 flex items-center gap-2"><WifiOff size={15}/>{goldError || 'ကမ္ဘာ့ရွှေဈေး မရရှိသေးပါ။'}</p>}
        {goldError && gold && <p className="text-xs text-amber-500">{goldError}</p>}
        {goldStale && <p className="text-xs text-amber-500">ဈေးနှုန်းဟောင်းနေနိုင်သည် သို့မဟုတ် ယခင် quote ကို ဆက်လက်ပြသထားသည်။</p>}
        {gold && <p className="text-[10px] text-muted-foreground">Source: {gold.quote.source || 'GoldAPI.net'} · ရယူချိန်: {new Date(gold.quote.recorded_at).toLocaleString('my-MM')}</p>}
        {gold && <p className="text-[10px] text-muted-foreground">{gold.quote.timestamp_basis === 'provider' ? 'Provider quote timestamp' : 'Provider timestamp မပါ — API ရယူစစ်ဆေးချိန်ကိုသာ ပြထားသည်။'}</p>}
      </article>
      <div className="rounded-xl border border-border bg-card p-3 space-y-3">
        <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">Metals · Energy · Major Forex</p><span className="text-[10px] text-muted-foreground">{globalCheckedAt ? globalCheckedAt.toLocaleTimeString('my-MM') : 'စစ်ဆေးနေသည်'}</span></div>
        <p className="text-[10px] text-amber-500">Biquote Broker/CFD indicative feed ဖြစ်သည်။ Exchange Spot သို့မဟုတ် အာမခံထားသော အရောင်းအဝယ်ဈေး မဟုတ်ပါ။</p>
        <div className="space-y-2">
          {globalQuotes.map(item => {
            const q = item.tick;
            const age = getBiquoteAgeSeconds(q);
            const fresh = isFreshBiquote(q);
            return <div key={item.symbol} className="rounded-lg border border-border/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium">{item.label}</span><span className={fresh ? 'text-[10px] text-emerald-500' : 'text-[10px] text-amber-500'}>{q ? (q.marketState === 'closed' ? 'Market closed · နောက်ဆုံးဈေး' : fresh ? 'Fresh quote' : 'Stale / အတည်မပြုနိုင်') : 'Quote မရရှိပါ'}</span></div>
              {q ? <><div className="grid grid-cols-2 gap-3"><div><p className="text-[10px] text-muted-foreground">Bid · အဝယ်</p><p className="font-mono text-sm font-semibold text-emerald-500">{fmt(q.bid, item.symbol === 'USDJPY' ? 3 : 2)}</p></div><div><p className="text-[10px] text-muted-foreground">Ask · အရောင်း</p><p className="font-mono text-sm font-semibold text-primary">{fmt(q.ask, item.symbol === 'USDJPY' ? 3 : 2)}</p></div></div><p className="text-[10px] text-muted-foreground">Source: {q.source || 'Biquote broker feed'} · Quote time: {new Date(q.timestamp).toLocaleString('my-MM')} · Age: {age !== null ? age + 's' : '—'}</p></> : <p className="text-[10px] text-amber-500">{item.error || 'Provider quote မရရှိပါ။'}</p>}
            </div>;
          })}
          {!globalQuotes.length && <p className="text-xs text-muted-foreground">Biquote Feed ကို ရယူနေပါသည်။</p>}
        </div>
        <p className="text-[10px] text-muted-foreground">Source: <a href="https://biquote.io/" target="_blank" rel="noreferrer" className="underline text-primary">Biquote</a> · Refresh 60 စက္ကန့်တိုင်း။ Timestamp မမှန်ခြင်း၊ ၅ မိနစ်ကျော်ခြင်း သို့မဟုတ် market ပိတ်ခြင်းရှိပါက Live ဟု မသတ်မှတ်ပါ။</p>
      </div>
    </section>

    <p className="text-[10px] leading-relaxed text-muted-foreground">XAU/USD သည် GoldAPI.net မှရရှိသော Spot Bid/Ask ဖြစ်သည်။ Provider timestamp မပါလျှင် ရယူစစ်ဆေးချိန်ကိုသာ ပြသည်။ SetLive FX သည် reference feed သာဖြစ်ပြီး လက်တွေ့ dealer quote ဟု အာမမခံပါ။ Provider ၏ feed freshness၊ liquidity နှင့် ဒေသအလိုက် အမှန်တကယ် deal price ကွာခြားနိုင်သည်။</p>
    <p className="text-center text-[10px] text-muted-foreground">Myanmar FX market data by <a href="https://setlive.myanmarnode.com/" target="_blank" rel="noreferrer" className="text-primary underline">SetLive</a> · Global gold spot by <a href="https://www.goldapi.net" target="_blank" rel="noreferrer" className="text-primary underline">GoldAPI.net</a></p>
    <AppFooter/>
  </main>;
}
