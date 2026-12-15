import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, Coins, RefreshCw, TrendingUp, Wallet, WifiOff } from 'lucide-react';
import { AppFooter } from '@/components/AppFooter';

type Currency = { code: string; name: string; rate: number };
type FxPayload = { source: string; source_url: string; updated_at: string; usd_reference_mmk: number | null; currencies: Currency[] };
type GoldQuote = { series: { code: string }; quote: { recorded_at: string; buy: string; sell: string }; stale?: boolean };
type GoldPayload = { data?: GoldQuote[] | { data?: GoldQuote[] } };\ntype Commodity = { symbol: string; name: string; price: number; currency: string; unit: string; updated_at: string; stale: boolean; delayed_minutes: number };\ntype CommodityPayload = { source: string; updated_at: string; data: Commodity[] };

const API_BASE = (import.meta.env.VITE_GOLD_MARKET_API_URL || 'https://gold-market-api.minthitsaraung06.workers.dev/api/market-prices/gold').replace(/\/api\/market-prices\/gold\/?$/, '');
const FX_URL = API_BASE + '/api/financial-market/currencies';
const GOLD_URL = API_BASE + '/api/market-prices/gold';\nconst COMMODITIES_URL = API_BASE + '/api/financial-market/commodities';
const fmt = (n: number, d = 2) => new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
function cache<T>(key: string): T | null { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) as T : null; } catch { return null; } }

export function FinancialMarketScreen() {
  const [fx, setFx] = useState<FxPayload | null>(() => cache<FxPayload>('financial-market-cbm-v1'));
  const [gold, setGold] = useState<GoldQuote | null>(() => cache<GoldQuote>('financial-market-gold-v1'));\n  const [commodities, setCommodities] = useState<Commodity[]>(() => cache<CommodityPayload>('financial-market-commodities-v1')?.data || []);\n  const [commodityError, setCommodityError] = useState('');
  const [loading, setLoading] = useState(!fx);
  const [error, setError] = useState('');
  const [goldError, setGoldError] = useState('');
  const [amount, setAmount] = useState('1');
  const [currency, setCurrency] = useState('USD');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    const results = await Promise.allSettled([
      fetch(FX_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('CBM FX HTTP ' + r.status); return await r.json() as FxPayload; }),
      fetch(GOLD_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('Gold API HTTP ' + r.status); return await r.json() as GoldPayload; }),\n      fetch(COMMODITIES_URL, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error('Commodity API HTTP ' + r.status); return await r.json() as CommodityPayload; }),
    ]);
    const f = results[0];
    if (f.status === 'fulfilled' && Array.isArray(f.value.currencies)) {
      setFx(f.value); try { localStorage.setItem('financial-market-cbm-v1', JSON.stringify(f.value)); } catch { /* cache optional */ }
    } else setError(f.status === 'rejected' ? String(f.reason) : 'CBM ဒေတာပုံစံ မမှန်ပါ။');
    const c = results[2];\n    if (c.status === 'fulfilled' && Array.isArray(c.value.data)) {\n      setCommodities(c.value.data); setCommodityError('');\n      try { localStorage.setItem('financial-market-commodities-v1', JSON.stringify(c.value)); } catch { /* cache optional */ }\n    } else setCommodityError('GoldPrice.dev commodity feed မရရှိသေးပါ။');\n    const g = results[1];
    if (g.status === 'fulfilled') {
      const rows = Array.isArray(g.value.data) ? g.value.data : g.value.data?.data;
      const q = rows?.find(x => x.series?.code === 'XAU/USD') || null;
      setGold(q); setGoldError(q ? '' : 'ကမ္ဘာ့ရွှေဈေး မရရှိသေးပါ။');
      if (q) { try { localStorage.setItem('financial-market-gold-v1', JSON.stringify(q)); } catch { /* cache optional */ } }
    } else setGoldError('ကမ္ဘာ့ရွှေဈေး မရရှိပါ။');
    setCheckedAt(new Date()); setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 15 * 60_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const rate = fx?.currencies.find(x => x.code === currency)?.rate;
  const converted = useMemo(() => Number.isFinite(Number(amount)) && Number(amount) >= 0 && rate ? Number(amount) * rate : null, [amount, rate]);
  const stale = fx?.updated_at ? Date.now() - Date.parse(fx.updated_at) > 48 * 60 * 60_000 : false;

  return <main className="px-4 pb-28 pt-3 space-y-4">
    <header className="flex items-center justify-between gap-3">
      <div><p className="text-xs text-muted-foreground">ရွှေ · ငွေကြေး · ကုန်စည်</p><h1 className="text-xl font-bold text-primary">Financial Market</h1><p className="text-xs text-muted-foreground">ငွေကြေးနှင့် ကမ္ဘာ့ဈေးကွက် Dashboard</p></div>
      <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm text-primary disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>ပြန်စစ်မည်</button>
    </header>

    <section className="rounded-xl border border-primary/20 bg-card p-3 space-y-2">
      <div className="flex justify-between text-xs"><span className="text-muted-foreground">ဒေတာချိတ်ဆက်မှု</span><span className={error ? 'text-amber-500' : 'text-emerald-500'}>{error ? 'တစ်စိတ်တစ်ပိုင်း ချို့ယွင်း' : fx ? 'ချိတ်ဆက်ထားသည်' : 'ချိတ်ဆက်နေသည်'}</span></div>
      <p className="text-xs text-muted-foreground">နောက်ဆုံးစစ်ဆေးချိန် — {checkedAt ? checkedAt.toLocaleString('my-MM') : '—'}</p>
      {error && <p className="text-xs text-amber-500 flex gap-2"><WifiOff size={14}/>{error}</p>}
      {stale && <p className="text-xs text-amber-500 flex gap-2"><AlertCircle size={14}/>CBM ဒေတာ ၄၈ နာရီကျော် ဟောင်းနေနိုင်သည်။</p>}
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><Wallet size={18} className="text-primary"/><h2 className="font-semibold">မြန်မာငွေလဲနှုန်း (CBM)</h2></div>
      <article className="rounded-xl border border-primary/25 bg-card p-4 space-y-2">
        <p className="text-xs text-muted-foreground">USD / MMK · CBM Reference Rate</p>
        <p className="text-3xl font-bold font-mono text-primary">{fx?.usd_reference_mmk ? fmt(fx.usd_reference_mmk) + ' ကျပ်' : '—'}</p>
        <div className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>ရင်းမြစ်: Central Bank of Myanmar</span><span>{fx?.updated_at ? new Date(fx.updated_at).toLocaleDateString('my-MM') : 'ရက်စွဲမရ'}</span></div>
        <p className="text-[11px] text-amber-500">CBM ရည်ညွှန်းနှုန်းဖြစ်ပြီး ပြင်ပဈေးကွက် အဝယ်/အရောင်းနှုန်း မဟုတ်ပါ။</p>
      </article>
    </section>

    <section className="rounded-xl border border-primary/20 bg-card p-4 space-y-3">
      <div className="flex items-center gap-2"><Coins size={18} className="text-primary"/><h2 className="font-semibold">ငွေကြေး ပြောင်းလဲတွက်ချက်ရန်</h2></div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground space-y-1">ငွေကြေးအမျိုးအစား<select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full rounded-lg border border-border bg-background p-2 text-foreground">{(fx?.currencies || []).map(x => <option key={x.code} value={x.code}>{x.code} · {x.name}</option>)}</select></label>
        <label className="text-xs text-muted-foreground space-y-1">ပမာဏ<input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} className="w-full rounded-lg border border-border bg-background p-2 text-foreground font-mono" placeholder="1"/></label>
      </div>
      <div className="rounded-lg bg-primary/10 p-3"><p className="text-xs text-muted-foreground">MMK ဖြင့် ခန့်မှန်းတန်ဖိုး</p><p className="text-2xl font-bold text-primary font-mono">{converted === null ? '—' : fmt(converted) + ' ကျပ်'}</p><p className="text-[10px] text-muted-foreground">၁ {currency} = {rate ? fmt(rate, 4) : '—'} MMK · CBM reference</p></div>
    </section>

    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">နိုင်ငံတကာငွေကြေးများ</h2><span className="text-[10px] text-muted-foreground">{fx?.currencies.length || 0} currencies</span></div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[1fr_auto] gap-2 border-b border-border px-3 py-2 text-[10px] text-muted-foreground"><span>ငွေကြေး</span><span>၁ ယူနစ်လျှင် MMK</span></div>
        {(fx?.currencies || []).map(x => <button key={x.code} onClick={() => { setCurrency(x.code); setAmount('1'); }} className="grid w-full grid-cols-[1fr_auto] items-center gap-2 border-b border-border/60 px-3 py-2.5 text-left last:border-0 hover:bg-primary/5"><span><strong className="text-sm">{x.code}</strong><span className="ml-2 text-[10px] text-muted-foreground">{x.name}</span></span><span className="font-mono text-sm tabular-nums">{fmt(x.rate, 4)}</span></button>)}
        {!fx && <p className="p-4 text-center text-sm text-muted-foreground">ငွေလဲနှုန်းများ ရယူနေပါသည်။</p>}
      </div>
      <p className="text-[10px] text-muted-foreground">ငွေကြေးတစ်ခုကို နှိပ်ပါက Converter တွင် ရွေးချယ်ပေးမည်။</p>
    </section>

    <section className="space-y-3">
      <div className="flex items-center gap-2"><TrendingUp size={18} className="text-primary"/><h2 className="font-semibold">ကမ္ဘာ့ကုန်စည်ဈေးကွက်</h2></div>
      <article className="rounded-xl border border-primary/20 bg-card p-4 space-y-2">
        <div className="flex items-center justify-between"><div><p className="font-semibold">XAU/USD · ကမ္ဘာ့ရွှေ</p><p className="text-[10px] text-muted-foreground">USD / Troy Ounce · GoldAPI.net</p></div><Activity size={18} className="text-primary"/></div>
        {gold ? <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">Bid · အဝယ်</p><p className="font-mono text-lg font-bold text-emerald-500">$ {fmt(Number(gold.quote.buy))}</p></div><div><p className="text-xs text-muted-foreground">Ask · အရောင်း</p><p className="font-mono text-lg font-bold text-primary">$ {fmt(Number(gold.quote.sell))}</p></div></div> : <p className="text-sm text-amber-500 flex items-center gap-2"><WifiOff size={15}/>{goldError || 'ဒေတာမရရှိသေးပါ။'}</p>}
        {gold?.stale && <p className="text-xs text-amber-500">ယခင်သိမ်းဆည်းထားသော ဒေတာဖြစ်သည်။</p>}
        {gold && <p className="text-[10px] text-muted-foreground">အချိန် — {new Date(gold.quote.recorded_at).toLocaleString('my-MM')}</p>}
      </article>
      <div className="rounded-xl border border-primary/20 bg-card p-3 space-y-2">
        <div className="flex items-center justify-between"><p className="text-sm font-medium">Precious & Industrial Metals</p><span className="text-[10px] text-muted-foreground">GoldPrice.dev · 15 မိနစ်နောက်ကျနိုင်</span></div>
        {commodities.map(x => <div key={x.symbol} className="flex items-center justify-between gap-2 border-b border-border/60 py-2 last:border-0"><div><p className="text-sm font-medium">{x.name} · {x.symbol.split('-')[0]}</p><p className="text-[10px] text-muted-foreground">{x.unit === 'troy_ounce' ? 'USD / Troy Ounce' : 'USD / Pound'} · {x.delayed_minutes ? x.delayed_minutes + ' min delayed' : 'time not specified'}</p></div><div className="text-right"><p className="font-mono text-sm font-semibold">{x.currency} {fmt(x.price, 3)}</p><p className={x.stale ? 'text-[10px] text-amber-500' : 'text-[10px] text-emerald-500'}>{x.stale ? 'Stale' : 'Available'}</p></div></div>)}
        {commodityError && <p className="text-xs text-amber-500">{commodityError}</p>}
        <div className="flex items-center justify-between border-t border-border pt-2 text-xs"><span className="text-muted-foreground">Brent Crude Oil</span><span className="text-amber-500">Feed မချိတ်ဆက်ရသေး</span></div>
        <div className="flex items-center justify-between text-xs"><span className="text-muted-foreground">WTI Crude Oil</span><span className="text-amber-500">Feed မချိတ်ဆက်ရသေး</span></div>
        <p className="text-[10px] text-muted-foreground">GoldPrice.dev အခမဲ့ feed သည် ၁၅ မိနစ်နောက်ကျနိုင်သည်။ Brent/WTI အတွက် သီးခြား energy data provider လိုအပ်သည်။</p>
      </div>
    </section>

    <p className="text-[10px] leading-relaxed text-muted-foreground">CBM ငွေလဲနှုန်းများသည် ရည်ညွှန်းနှုန်းများသာဖြစ်ပြီး ဘဏ်/ပြင်ပငွေလဲဆိုင်၏ အမှန်တကယ် အဝယ်/အရောင်းနှုန်း ကွာခြားနိုင်သည်။</p>
    <p className="text-center text-[10px] text-muted-foreground">FX data by <a href="https://forex.cbm.gov.mm/" target="_blank" rel="noreferrer" className="text-primary underline">Central Bank of Myanmar</a> · Gold data by <a href="https://www.goldapi.net" target="_blank" rel="noreferrer" className="text-primary underline">GoldAPI.net</a></p>
    <AppFooter/>
  </main>;
}
