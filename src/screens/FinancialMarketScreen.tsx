import { useCallback, useEffect, useMemo, useState } from 'react';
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
function cache<T>(key: string): T | null { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) as T : null; } catch { return null; } }

export function FinancialMarketScreen() {
  const [fx, setFx] = useState<FxPayload | null>(() => cache<FxPayload>('financial-market-live-fx-v2'));
  const [gold, setGold] = useState<GoldQuote | null>(() => cache<GoldQuote>('financial-market-gold-v1'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [goldError, setGoldError] = useState('');
  const [amount, setAmount] = useState('1');
  const [currency, setCurrency] = useState('USD');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    const results = await Promise.allSettled([
      fetch(FX_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('SetLive currency API HTTP ' + r.status); return await r.json() as FxPayload; }),
      fetch(GOLD_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('GoldAPI HTTP ' + r.status); return await r.json() as GoldPayload; }),
    ]);
    const f = results[0];
    if (f.status === 'fulfilled' && Array.isArray(f.value.currencies)) {
      setFx(f.value);
      try { localStorage.setItem('financial-market-live-fx-v2', JSON.stringify(f.value)); } catch { /* optional cache */ }
    } else setError(f.status === 'rejected' ? String(f.reason) : 'ပြင်ပဈေးကွက် FX ဒေတာပုံစံ မမှန်ပါ။');
    const g = results[1];
    if (g.status === 'fulfilled') {
      const rows = Array.isArray(g.value.data) ? g.value.data : g.value.data?.data;
      const q = rows?.find(x => x.series?.code === 'XAU/USD') || null;
      setGold(q); setGoldError(q ? '' : 'XAU/USD ကမ္ဘာ့ရွှေဈေး မရရှိသေးပါ။');
      if (q) { try { localStorage.setItem('financial-market-gold-v1', JSON.stringify(q)); } catch { /* optional cache */ } }
    } else setGoldError(g.reason instanceof Error ? g.reason.message : 'ကမ္ဘာ့ရွှေဈေး မရရှိပါ။');
    setCheckedAt(new Date()); setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 5 * 60_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const selected = fx?.currencies.find(x => x.code === currency);
  const converted = useMemo(() => Number.isFinite(Number(amount)) && Number(amount) >= 0 && selected ? Number(amount) * selected.buy : null, [amount, selected]);
  const fxAge = fx?.updated_at ? Date.now() - Date.parse(fx.updated_at) : 0;
  const fxStale = !fx || !Number.isFinite(fxAge) || fxAge > 30 * 60_000 || fx.currencies.some(x => x.stale);
  const goldAge = gold?.quote.recorded_at ? Date.now() - Date.parse(gold.quote.recorded_at) : Number.POSITIVE_INFINITY;
  const goldStale = !gold || Boolean(gold.stale) || !Number.isFinite(goldAge) || goldAge > 6 * 60 * 60_000;
  const currencies = fx?.currencies ?? [];

  return <main className="px-4 pb-28 pt-3 space-y-4">
    <header className="flex items-center justify-between gap-3">
      <div><p className="text-xs text-muted-foreground">လက်တွေ့ဈေးကွက်ဒေတာသာ</p><h1 className="text-xl font-bold text-primary">Financial Market</h1><p className="text-xs text-muted-foreground">Global Spot · Myanmar FX Market</p></div>
      <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm text-primary disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>ပြန်စစ်မည်</button>
    </header>

    <section className="rounded-xl border border-primary/20 bg-card p-3 space-y-2">
      <div className="flex justify-between text-xs"><span className="text-muted-foreground">ဈေးကွက်ဒေတာအခြေအနေ</span><span className={error || goldError ? 'text-amber-500' : 'text-emerald-500'}>{error || goldError ? 'Feed အချို့ မရရှိ' : goldStale || fxStale ? 'ဒေတာဟောင်းနိုင်သည်' : 'API ဒေတာရရှိ'}</span></div>
      <p className="text-xs text-muted-foreground">App မှ API စစ်ဆေးချိန် — {checkedAt ? checkedAt.toLocaleString('my-MM') : '—'}</p>
      {error && <p className="text-xs text-amber-500 flex gap-2"><WifiOff size={14}/>{error}</p>}
      {fxStale && fx && <p className="text-xs text-amber-500">FX quote အချို့ ဟောင်းနေနိုင်သည်။ Quote တစ်ခုချင်းစီ၏ အချိန်ကို စစ်ဆေးပါ။</p>}
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><Wallet size={18} className="text-primary"/><h2 className="font-semibold">မြန်မာ့ ပြင်ပငွေလဲဈေးကွက်</h2></div>
      <article className="rounded-xl border border-primary/25 bg-card p-4 space-y-2">
        <p className="text-xs text-muted-foreground">USD / MMK · SetLive Reference Buy / Sell</p>
        <p className="text-[10px] text-amber-500">Reference / indicative feed သာဖြစ်ပြီး အတည်ပြုထားသော Dealer သို့မဟုတ် ပြင်ပဈေးကွက်ပေါက်ဈေး မဟုတ်ပါ။</p>
        {(() => { const usd = currencies.find(x => x.code === 'USD'); return usd ? <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">အဝယ်ဈေး · Buy</p><p className="text-2xl font-bold font-mono text-emerald-500">{fmt(usd.buy, 2)}</p></div><div><p className="text-xs text-muted-foreground">အရောင်းဈေး · Sell</p><p className="text-2xl font-bold font-mono text-primary">{fmt(usd.sell, 2)}</p></div><p className="col-span-2 text-[10px] text-muted-foreground">Source: {usd.source} · {new Date(usd.recorded_at).toLocaleString('my-MM')} {usd.stale ? '· STALE' : '· Feed quote'}</p></div> : <p className="text-sm text-amber-500">{error || 'USD/MMK လက်တွေ့ဈေး မရရှိသေးပါ။'}</p>; })()}
        <p className="text-[10px] text-amber-500">SetLive Reference Feed ဖြစ်သည်။ လက်တွေ့ Dealer အဝယ်/အရောင်းဈေးအဖြစ် မယူဆပါနှင့်။</p>
      </article>
    </section>

    <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-3">
      <div className="flex items-center gap-2"><Coins size={18} className="text-primary"/><h2 className="font-semibold">ပြင်ပဈေးကွက် ငွေကြေး Converter</h2></div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground space-y-1">ငွေကြေး<select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full rounded-lg border border-border bg-background p-2 text-foreground">{currencies.map(x => <option key={x.code} value={x.code}>{x.code} · {x.name}</option>)}</select></label>
        <label className="text-xs text-muted-foreground space-y-1">ပမာဏ<input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} className="w-full rounded-lg border border-border bg-background p-2 text-foreground font-mono" placeholder="1"/></label>
      </div>
      <div className="rounded-lg bg-primary/10 p-3"><p className="text-xs text-muted-foreground">ငွေလဲဆိုင်က သင့်ထံမှ ဝယ်ယူသည့်နှုန်း (Buy) ဖြင့် MMK တန်ဖိုး</p><p className="text-2xl font-bold text-primary font-mono">{converted === null ? '—' : fmt(converted) + ' ကျပ်'}</p><p className="text-[10px] text-muted-foreground">၁ {currency} = {selected ? fmt(selected.buy, 4) : '—'} MMK</p></div>
    </section>

    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">ပြင်ပဈေးကွက် ငွေကြေးများ</h2><span className="text-[10px] text-muted-foreground">{currencies.length} pairs</span></div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-border px-3 py-2 text-[10px] text-muted-foreground"><span>Currency</span><span>Buy · MMK</span><span>Sell · MMK</span></div>
        {currencies.map(x => <button key={x.code} onClick={() => { setCurrency(x.code); setAmount('1'); }} className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-border/60 px-3 py-2.5 text-left last:border-0 hover:bg-primary/5"><span><strong className="text-sm">{x.code}</strong><span className="block text-[10px] text-muted-foreground">{x.name}</span><span className="block text-[9px] text-muted-foreground">{new Date(x.recorded_at).toLocaleTimeString('my-MM')}</span></span><span className="font-mono text-xs text-emerald-500 tabular-nums">{fmt(x.buy, 2)}</span><span className="font-mono text-xs text-primary tabular-nums">{fmt(x.sell, 2)}</span></button>)}
        {!currencies.length && <p className="p-4 text-center text-sm text-muted-foreground">လက်တွေ့ဈေးကွက် FX Feed ကို ရယူနေပါသည်။</p>}
      </div>
      <p className="text-[10px] text-muted-foreground">Source: SetLive · Reference data only; not verified dealer quotes.</p>
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><TrendingUp size={18} className="text-primary"/><h2 className="font-semibold">ကမ္ဘာ့ Spot ဈေးကွက်</h2></div>
      <article className="rounded-xl border border-primary/20 bg-card p-4 space-y-2">
        <div className="flex items-center justify-between"><div><p className="font-semibold">XAU/USD · ကမ္ဘာ့ရွှေ Spot</p><p className="text-[10px] text-muted-foreground">USD / Troy Ounce · GoldAPI.net</p></div><Activity size={18} className="text-primary"/></div>
        {gold ? <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">Bid · အဝယ်</p><p className="font-mono text-lg font-bold text-emerald-500">$ {fmt(Number(gold.quote.buy))}</p></div><div><p className="text-xs text-muted-foreground">Ask · အရောင်း</p><p className="font-mono text-lg font-bold text-primary">$ {fmt(Number(gold.quote.sell))}</p></div></div> : <p className="text-sm text-amber-500 flex items-center gap-2"><WifiOff size={15}/>{goldError || 'ကမ္ဘာ့ရွှေဈေး မရရှိသေးပါ။'}</p>}
        {goldStale && <p className="text-xs text-amber-500">ဈေးနှုန်းဟောင်းနေနိုင်သည် သို့မဟုတ် ယခင် quote ကို ဆက်လက်ပြသထားသည်။</p>}
        {gold && <p className="text-[10px] text-muted-foreground">Source: {gold.quote.source || 'GoldAPI.net'} · ရယူချိန်: {new Date(gold.quote.recorded_at).toLocaleString('my-MM')}</p>}
        {gold && <p className="text-[10px] text-muted-foreground">{gold.quote.timestamp_basis === 'provider' ? 'Provider quote timestamp' : 'Provider timestamp မပါ — API ရယူစစ်ဆေးချိန်ကိုသာ ပြထားသည်။'}</p>}
      </article>
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-3 space-y-1">
        <p className="text-sm font-medium">အခြား Global Markets</p>
        {['Silver · XAG/USD','Platinum · XPT/USD','Palladium · XPD/USD','Brent / WTI Crude Oil','Major Forex Crosses'].map(x => <div key={x} className="flex items-center justify-between text-xs"><span className="text-muted-foreground">{x}</span><span className="text-amber-500">Live feed မချိတ်ဆက်ရသေး</span></div>)}
        <p className="text-[10px] text-muted-foreground">Live bid/ask feed ရရှိပြီး timestamp အတည်ပြုနိုင်မှသာ ဈေးနှုန်းပြပါမည်။ Delayed/reference rate ကို live price ဟု မဖော်ပြပါ။</p>
      </div>
    </section>

    <p className="text-[10px] leading-relaxed text-muted-foreground">XAU/USD သည် GoldAPI.net မှရရှိသော Spot Bid/Ask ဖြစ်သည်။ Provider timestamp မပါလျှင် ရယူစစ်ဆေးချိန်ကိုသာ ပြသည်။ SetLive FX သည် reference feed သာဖြစ်ပြီး လက်တွေ့ dealer quote ဟု အာမမခံပါ။ Provider ၏ feed freshness၊ liquidity နှင့် ဒေသအလိုက် အမှန်တကယ် deal price ကွာခြားနိုင်သည်။</p>
    <p className="text-center text-[10px] text-muted-foreground">Myanmar FX market data by <a href="https://setlive.myanmarnode.com/" target="_blank" rel="noreferrer" className="text-primary underline">SetLive</a> · Global gold spot by <a href="https://www.goldapi.net" target="_blank" rel="noreferrer" className="text-primary underline">GoldAPI.net</a></p>
    <AppFooter/>
  </main>;
}
