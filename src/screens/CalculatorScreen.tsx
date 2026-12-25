import { useCallback, useEffect, useState } from 'react';
import { GoldWeightInput } from '@/components/GoldWeightInput';
import { AppFooter } from '@/components/AppFooter';
import { useAppTheme } from '@/components/AppThemeProvider';
import {
  emptyWeight,
  addWeights,
  subtractWeights,
  calculatePrice,
  goldToMoney,
  calculateGoldToMoney,
  calculateCashToGold,
  calculateGoldDifference,
  gemToGoldUnits,
  waxToGoldWithFactor,
  weightPerInch,
  calculateRatiPrice,
  formatWeight,
  formatMMK,
  normalizeWeight,
  toTotalPoints,
  fromTotalPoints,
  type GoldWeight,
} from '@/lib/goldUtils';

import { Plus, RefreshCw, Trash2 } from 'lucide-react';

type GoldMarketQuote = {
  series: { code: string; name?: { my?: string; en?: string }; unit?: string; quote_currency?: string };
  quote: { recorded_at: string; buy: string; sell: string; source?: string };
  stale?: boolean;
};
type GoldMarketPayload = { result?: number; message?: string; data?: GoldMarketQuote[] | { data?: GoldMarketQuote[]; gold?: GoldMarketQuote[]; } };

const GOLD_MARKET_API_URL = import.meta.env.VITE_GOLD_MARKET_API_URL || 'https://gold-market-api.minthitsaraung06.workers.dev/api/market-prices/gold';
const GOLD_MARKET_CACHE_KEY = 'gold-market-quotes-v1';
const MAX_GOLD_QUOTE_AGE_MS = 6 * 60 * 60 * 1000;

function isStructurallyValidGoldQuote(value: unknown): value is GoldMarketQuote {
  if (!value || typeof value !== 'object') return false;
  const quote = value as Partial<GoldMarketQuote>;
  const buy = Number(quote.quote?.buy), sell = Number(quote.quote?.sell);
  return typeof quote.series?.code === 'string' &&
    quote.series.code.length > 0 &&
    quote.series.quote_currency === 'MMK' &&
    typeof quote.quote?.recorded_at === 'string' &&
    Number.isFinite(Date.parse(quote.quote.recorded_at)) &&
    Number.isFinite(buy) && buy > 0 &&
    Number.isFinite(sell) && sell >= buy;
}

function readCachedGoldQuotes(): GoldMarketQuote[] {
  try {
    const raw = localStorage.getItem(GOLD_MARKET_CACHE_KEY);
    if (!raw) return [];
    const rows = JSON.parse(raw) as unknown;
    return Array.isArray(rows) ? rows.filter(isStructurallyValidGoldQuote) : [];
  } catch {
    return [];
  }
}

function isFreshGoldQuote(quote: GoldMarketQuote | null | undefined): quote is GoldMarketQuote {
  if (!quote || quote.stale || quote.series.quote_currency !== 'MMK') return false;
  const buy = Number(quote.quote.buy), sell = Number(quote.quote.sell);
  const timestamp = Date.parse(quote.quote.recorded_at || '');
  const age = Date.now() - timestamp;
  return Number.isFinite(buy) && buy > 0 && Number.isFinite(sell) && sell >= buy &&
    Number.isFinite(timestamp) && age >= -5 * 60_000 && age <= MAX_GOLD_QUOTE_AGE_MS;
}

function getLatest16PaeQuote(rows: GoldMarketQuote[]): GoldMarketQuote | null {
  return rows
    .filter(item => item.series?.code?.toLowerCase() === '16peye')
    .sort((a, b) => Date.parse(b.quote?.recorded_at || '') - Date.parse(a.quote?.recorded_at || ''))[0] || null;
}

function getPurityQuote(rows: GoldMarketQuote[]): GoldMarketQuote | null {
  // Never fall back to an older observation if the newest 16-pae quote is stale or invalid.
  const latest = getLatest16PaeQuote(rows);
  return isFreshGoldQuote(latest) ? latest : null;
}

function getPurityPrice(rows: GoldMarketQuote[], purity: number, side: 'buy' | 'sell'): { price: number; estimated: boolean } {
  const base = getPurityQuote(rows);
  if (!base) return { price: 0, estimated: purity !== 16 };
  return { price: Number(base.quote[side]) * purity / 16, estimated: purity !== 16 };
}

interface GoldPricePanelProps {
  quotes: GoldMarketQuote[];
  purity: number;
  loading: boolean;
  error: string;
  mode: 'market' | 'manual';
  side: 'buy' | 'sell';
  manualBuy: string;
  manualSell: string;
  onModeChange: (mode: 'market' | 'manual') => void;
  onSideChange: (side: 'buy' | 'sell') => void;
  onManualBuyChange: (value: string) => void;
  onManualSellChange: (value: string) => void;
  onRefresh: () => void;
}

function GoldPricePanel(props: GoldPricePanelProps) {
  const { quotes, purity, loading, error, mode, side, manualBuy, manualSell, onModeChange, onSideChange, onManualBuyChange, onManualSellChange, onRefresh } = props;
  const buyQuote = getPurityPrice(quotes, purity, 'buy');
  const sellQuote = getPurityPrice(quotes, purity, 'sell');
  const buy = mode === 'market'
    ? (buyQuote.price > 0 ? String(buyQuote.price) : '')
    : (Number(manualBuy) > 0 ? String(Number(manualBuy) * purity / 16) : '');
  const sell = mode === 'market'
    ? (sellQuote.price > 0 ? String(sellQuote.price) : '')
    : (Number(manualSell) > 0 ? String(Number(manualSell) * purity / 16) : '');
  const latestQuote = getLatest16PaeQuote(quotes);
  const selectedQuote = getPurityQuote(quotes);
  const estimated = mode === 'market' && (side === 'buy' ? buyQuote.estimated : sellQuote.estimated);
  const active = side === 'buy' ? buy : sell;
  return (
    <section className="calculator-market-panel rounded-xl border border-primary/25 bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{purity} ပဲရည် ရွှေဈေး · တစ်ကျပ်သား</p>
          <p className="text-[10px] text-muted-foreground">SetLive · ပြည်တွင်း ရည်ညွှန်းဈေး</p>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading} aria-label="ရွှေဈေး ပြန်စစ်ရန်" className="rounded-lg border border-primary/30 p-2 text-primary disabled:opacity-50">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-muted/30 p-2">
          <p className="text-[10px] text-muted-foreground">အဝယ်ဈေး · Buy</p>
          <p className="font-mono font-semibold text-emerald-500">{buy ? formatMMK(Number(buy)) : '—'} ကျပ်</p>
        </div>
        <div className="rounded-lg bg-muted/30 p-2">
          <p className="text-[10px] text-muted-foreground">အရောင်းဈေး · Sell</p>
          <p className="font-mono font-semibold text-primary">{sell ? formatMMK(Number(sell)) : '—'} ကျပ်</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onSideChange('buy')} aria-pressed={side === 'buy'} className={`rounded-lg border p-2 text-xs ${side === 'buy' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500' : 'border-border text-muted-foreground'}`}>ဆိုင်က ရွှေဝယ်ဈေး</button>
        <button type="button" onClick={() => onSideChange('sell')} aria-pressed={side === 'sell'} className={`rounded-lg border p-2 text-xs ${side === 'sell' ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}>ဆိုင်က ရွှေရောင်းဈေး</button>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => onModeChange('market')} aria-pressed={mode === 'market'} className={`flex-1 rounded-lg p-2 text-xs ${mode === 'market' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>ဈေးကွက် ရည်ညွှန်းဈေး</button>
        <button type="button" onClick={() => onModeChange('manual')} aria-pressed={mode === 'manual'} className={`flex-1 rounded-lg p-2 text-xs ${mode === 'manual' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>ကိုယ်တိုင်ဈေးထည့်မည်</button>
      </div>
      {mode === 'manual' && (
        <div className="grid grid-cols-2 gap-2">
          <NumberInput value={manualBuy} onChange={onManualBuyChange} label="၁၆ ပဲရည် အခြေခံ အဝယ်ဈေး" placeholder="10800000" />
          <NumberInput value={manualSell} onChange={onManualSellChange} label="၁၆ ပဲရည် အခြေခံ အရောင်းဈေး" placeholder="10900000" />
          <p className="col-span-2 text-[11px] text-muted-foreground">ထည့်သွင်းသောဈေးသည် ၁၆ ပဲရည် တစ်ကျပ်သားဈေးဖြစ်သည်။ ရွေးချယ်ထားသော ပဲရည်အလိုက် အောက်ပါဈေးနှုန်းကို အလိုအလျောက် အချိုးကျပြောင်းလဲပေးမည်။</p>
        </div>
      )}
      <div className="text-xs text-muted-foreground space-y-1">
        <p>အသုံးပြုမည့်ဈေး — <strong className="text-foreground">{active ? formatMMK(Number(active)) + ' ကျပ်' : 'မရရှိသေးပါ'}</strong></p>
        <p>{side === 'buy' ? 'ဆိုင်က သင့်ထံမှ ရွှေဝယ်ယူမည့်ဈေးကို အသုံးပြုနေသည်။' : 'ဆိုင်က သင့်အား ရွှေရောင်းချမည့်ဈေးကို အသုံးပြုနေသည်။'}</p>
        {mode === 'market' && latestQuote && <p>နောက်ဆုံးရင်းမြစ်ဈေးအချိန် — {new Date(latestQuote.quote.recorded_at).toLocaleString('my-MM')} · {latestQuote.quote.source || 'SetLive'} · {isFreshGoldQuote(latestQuote) ? 'လတ်ဆတ်' : 'ဈေးဟောင်း/တွက်ချက်ရာတွင် အသုံးမပြု'}</p>}
        {estimated && <p className="text-amber-500">၁၆ ပဲရည် အခြေခံဈေးမှ {purity} ပဲရည်အတွက် အချိုးကျတွက်ထားသောဈေးဖြစ်သည်။</p>}
        {mode === 'market' && !selectedQuote && <p>လက်ရှိအသုံးပြုနိုင်သော ၁၆ ပဲရည် ရည်ညွှန်းဈေး မရရှိသေးပါ။ နောက်ဆုံးရင်းမြစ်ဈေးသည် ၆ နာရီကျော်ပါက တွက်ချက်မှုတွင် မသုံးပါ။ ကိုယ်တိုင်ဈေးထည့်နိုင်ပါသည်။</p>}
        {error && <p className="text-amber-500">{error}</p>}
        <p className="text-amber-500">သတိပြုရန် — SetLive သည် အများပြည်သူရင်းမြစ်များမှ စုစည်းထားသော ရည်ညွှန်းဈေးသာဖြစ်ပြီး အတည်ပြု Dealer ပေါက်ဈေး မဟုတ်ပါ။ အမှန်တကယ် အရောင်းအဝယ်ဈေးအတွက် ကိုယ်တိုင်ဈေးထည့်ပါ။</p>
      </div>
    </section>
  );
}


interface NumberInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
}

/**
 * Keep this component at module scope. Defining it inside CalculatorScreen
 * changes its component identity on every keystroke, causing the input to
 * unmount/remount and lose focus (which dismisses the mobile keyboard).
 */
function NumberInput({ value, onChange, label, placeholder }: NumberInputProps) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">{label}</label>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        min={0}
        step="any"
        onChange={(event) => {
          const nextValue = event.target.value;
          if (nextValue !== '') {
            const numericValue = Number(nextValue);
            if (!Number.isFinite(numericValue) || numericValue < 0) return;
          }
          onChange(nextValue);
        }}
        placeholder={placeholder}
        className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1"
      />
    </div>
  );
}

type SubMenu =
  | 'goldToMoney'
  | 'moneyToGold'
  | 'addSub'
  | 'perInch'
  | 'takeReturn'
  | 'gem'
  | 'wax'
  | 'ratiPrice';

const SUB_MENUS: { id: SubMenu; label: string; icon: string }[] = [
  { id: 'goldToMoney', label: 'ရွှေ→ငွေ', icon: '💰' },
  { id: 'moneyToGold', label: 'ငွေ→ရွှေ', icon: '💵' },
  { id: 'addSub', label: 'ပေါင်း/နုတ်', icon: '⚖️' },
  { id: 'perInch', label: 'လက်မတွက်', icon: '📏' },
  { id: 'takeReturn', label: 'အထည်ယူ/အပ်', icon: '📋' },
  { id: 'gem', label: 'စိန်/ကျောက်', icon: '💎' },
  { id: 'wax', label: 'ဖယောင်း', icon: '🕯️' },
  { id: 'ratiPrice', label: 'ရတီဈေး', icon: '💎' },
];

export function CalculatorScreen() {
  const { theme } = useAppTheme();
  const [subMenu, setSubMenu] = useState<SubMenu>('goldToMoney');

  // Shared market quote and manual override
  const [marketQuotes, setMarketQuotes] = useState<GoldMarketQuote[]>(readCachedGoldQuotes);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [priceMode, setPriceMode] = useState<'market' | 'manual'>('market');
  const [priceSide, setPriceSide] = useState<'buy' | 'sell'>('buy');
  // Manual prices are always entered as a 16-pae base; all other grades derive from it.
  const [manualBuyPrice, setManualBuyPrice] = useState('');
  const [manualSellPrice, setManualSellPrice] = useState('');
  const [purity, setPurity] = useState('16');
  const selectedPurity = Number(purity);
  const marketPriceResult = getPurityPrice(marketQuotes, selectedPurity, priceSide);
  const selectedGradePrice = priceMode === 'market'
    ? (marketPriceResult.price > 0 ? String(marketPriceResult.price) : '')
    : (() => {
        const base = Number(priceSide === 'buy' ? manualBuyPrice : manualSellPrice);
        return Number.isFinite(base) && base > 0 ? String(base * selectedPurity / 16) : '';
      })();
  // Existing calculation core expects a 16-pae reference price; convert the selected-grade quote back to that base.
  const marketPrice = selectedGradePrice && selectedPurity > 0
    ? String(Number(selectedGradePrice) * 16 / selectedPurity)
    : '';

  const refreshMarketQuote = useCallback(async () => {
    setQuoteLoading(true);
    setQuoteError('');
    try {
      const response = await fetch(GOLD_MARKET_API_URL, {
        // POST asks the Worker to refresh its cached SetLive domestic quote
        // when the snapshot is absent or at least four hours old.
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      const payload = await response.json() as GoldMarketPayload;
      if (!response.ok || payload.result === 0) throw new Error(payload.message || `ဈေးနှုန်း API HTTP ${response.status}`);
      const rows = Array.isArray(payload.data)
        ? payload.data
        : (payload.data?.gold || payload.data?.data || []);
      const validRows = rows.filter(isStructurallyValidGoldQuote);
      const baseQuote = getLatest16PaeQuote(validRows);
      if (!baseQuote) throw new Error('၁၆ ပဲရည် အခြေခံဈေး မရရှိသေးပါ။');
      setMarketQuotes(validRows);
      try { localStorage.setItem(GOLD_MARKET_CACHE_KEY, JSON.stringify(validRows)); } catch { /* optional local cache */ }
      if (!isFreshGoldQuote(baseQuote)) setQuoteError('ရည်ညွှန်းဈေးသည် ဟောင်းနေနိုင်သည်။ ကိုယ်တိုင်ဈေးထည့်ပါ။');
    } catch (cause) {
      setQuoteError(cause instanceof Error ? cause.message : 'ရွှေဈေးရယူမရပါ။');
    } finally {
      setQuoteLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMarketQuote();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshMarketQuote();
    }, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [refreshMarketQuote]);

  const pricePanel = (
    <GoldPricePanel
      quotes={marketQuotes}
      purity={selectedPurity}
      loading={quoteLoading}
      error={quoteError}
      mode={priceMode}
      side={priceSide}
      manualBuy={manualBuyPrice}
      manualSell={manualSellPrice}
      onModeChange={setPriceMode}
      onSideChange={setPriceSide}
      onManualBuyChange={setManualBuyPrice}
      onManualSellChange={setManualSellPrice}
      onRefresh={() => void refreshMarketQuote()}
    />
  );

  // Gold to Money
  const [gtmWeight, setGtmWeight] = useState<GoldWeight>(emptyWeight());
  const [gtmWastage, setGtmWastage] = useState<GoldWeight>(emptyWeight());

  // Money to Gold
  const [cashAmount, setCashAmount] = useState('');
  const [wastageYway, setWastageYway] = useState('');
  const [laborFee, setLaborFee] = useState('');
  const [useWaste, setUseWaste] = useState(true);
  const [useLabor, setUseLabor] = useState(true);

  // Add/Subtract
  const [addSubMode, setAddSubMode] = useState<'add' | 'sub'>('add');
  const [weights, setWeights] = useState<GoldWeight[]>([emptyWeight(), emptyWeight()]);

  // Per Inch
  const [inches, setInches] = useState('');
  const [kyatPerInch, setKyatPerInch] = useState('');
  const [paePerInch, setPaePerInch] = useState('');
  const [ywayPerInch, setYwayPerInch] = useState('');
  const [pointPerInch, setPointPerInch] = useState('');

  // Length multiplier
  const [targetInch, setTargetInch] = useState('');
  const [ratioVal, setRatioVal] = useState('');


  // Take/Return
  const [givenWeight, setGivenWeight] = useState<GoldWeight>(emptyWeight());
  const [returnedWeight, setReturnedWeight] = useState<GoldWeight>(emptyWeight());
  const [wasteWeight, setWasteWeight] = useState<GoldWeight>(emptyWeight());

  // Gem
  const [carat, setCarat] = useState('');

  // Wax
  const [waxWeight, setWaxWeight] = useState('');
  const [waxPaeYe, setWaxPaeYe] = useState('14');
  const [waxFactor, setWaxFactor] = useState('14.5');

  // Rati price
  const [ratiCarat, setRatiCarat] = useState('');
  const [pricePerRati, setPricePerRati] = useState('');
  const [rattiPerCarat, setRattiPerCarat] = useState('');

  const updateWeight = (i: number, w: GoldWeight) => {
    const next = [...weights];
    next[i] = w;
    setWeights(next);
  };
  const addRow = () => setWeights([...weights, emptyWeight()]);
  const removeRow = (i: number) => {
    if (weights.length <= 2) return;
    setWeights(weights.filter((_, idx) => idx !== i));
  };

  const ResultBox = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="calculator-result-panel sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
      <p className="text-xs text-muted-foreground uppercase tracking-widest">{title}</p>
      {children}
    </div>
  );

  return (
    <div className={`calculator-screen theme-${theme} px-4 pb-28 space-y-4`} data-calculator-theme={theme}>
      {/* Sub-menu tabs - scrollable */}
      <div className="calculator-tabs flex gap-1.5 overflow-x-auto no-scrollbar py-1" role="tablist" aria-label="တွက်ချက်မှုအမျိုးအစား">
        {SUB_MENUS.map((m) => (
          <button
            key={m.id}
            onClick={() => { setSubMenu(m.id); if (m.id === 'goldToMoney') setPriceSide('buy'); else if (m.id === 'moneyToGold') setPriceSide('sell'); }}
            className={`calculator-tab flex-shrink-0 py-2 px-3 text-xs font-medium rounded-xl transition-all ${
              subMenu === m.id
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-card text-muted-foreground hover:text-foreground gold-ring'
            }`}
          >
            <span className="mr-1">{m.icon}</span>{m.label}
          </button>
        ))}
      </div>

      {/* ===== ရွှေ → ငွေ (Gold to Money) ===== */}
      {subMenu === 'goldToMoney' && (() => {
        const price = parseFloat(marketPrice) || 0;
        const pur = parseFloat(purity) || 16;
        const breakdown = price ? calculateGoldToMoney(gtmWeight, gtmWastage, price, pur) : null;
        const cost = breakdown?.totalCost ?? 0;
        return (
          <>
            <ResultBox title={`စုစုပေါင်း ကျသင့်ငွေ (${pur} ပဲရည်)`}>
              {breakdown ? (
                <>
                  <p className="text-2xl font-bold text-primary font-mono">{formatMMK(cost)} ကျပ်</p>
                  <div className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground space-y-1">
                    <p>ရွှေအသားဈေး: {formatMMK(breakdown.goldCost)} ကျပ်</p>
                    <p>အလျော့တွက်ဈေး: {formatMMK(breakdown.wastageCost)} ကျပ်</p>
                    <p>စုစုပေါင်း: {formatMMK(breakdown.totalCost)} ကျပ်</p>
                  </div>
                </>
              ) : (
                <p role="status" className="text-sm font-semibold text-amber-500">
                  အသုံးပြုနိုင်သော ရွှေဈေးမရရှိသေးပါ။ ဈေးနှုန်းကို ပြန်စစ်ပါ သို့မဟုတ် ကိုယ်တိုင်ဈေးထည့်ပါ။ ၀ ကျပ်ဟု ရလဒ်မပြပါ။
                </p>
              )}
            </ResultBox>
            {pricePanel}
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <div>
                  <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည်</label>
                  <select value={purity} onChange={(e) => setPurity(e.target.value)}
                    className="w-full bg-input gold-ring rounded-lg p-3 text-foreground font-mono outline-none mt-1">
                    {[16, 15, 14.2, 14, 13, 12].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
              </div>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <GoldWeightInput value={gtmWeight} onChange={setGtmWeight} label="ရွှေအလေးချိန်" />
            </div>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <GoldWeightInput value={gtmWastage} onChange={setGtmWastage} label="အလျော့တွက် (Wastage)" />
            </div>
          </>
        );
      })()}

      {/* ===== ငွေ → ရွှေ (Money to Gold) ===== */}
      {subMenu === 'moneyToGold' && (() => {
        const result = cashAmount && marketPrice
          ? calculateCashToGold(
              parseFloat(cashAmount), parseFloat(marketPrice),
              parseFloat(wastageYway) || 0, parseFloat(laborFee) || 0,
              selectedPurity, useWaste, useLabor
            )
          : null;
        return (
          <>
            {cashAmount && !marketPrice && (
              <ResultBox title="ရွှေဈေး မရရှိသေးပါ">
                <p role="alert" className="text-sm font-semibold text-amber-500">
                  ရွှေဈေး မရရှိသေးသောကြောင့် အလေးချိန်ကို မတွက်နိုင်ပါ။ ဈေးကွက်ဈေး ပြန်စစ်ပါ သို့မဟုတ် ကိုယ်တိုင်ဈေးထည့်ပါ။
                </p>
              </ResultBox>
            )}
            {result && (
              <ResultBox title={result.status === 'ok' ? "ရရှိမည့် ရွှေအလေးချိန်" : "ငွေမလုံလောက်ပါ"}>
                {result.status === 'ok' ? (
                  <>
                    <p className="text-2xl font-bold text-primary font-mono">{formatWeight(result.weight)}</p>
                    <p className="text-sm text-muted-foreground">
                      {result.weight.kyat} ကျပ် {result.weight.pae} ပဲ {result.weight.yway} ရွေး {result.weight.point} ပွိုင့်
                    </p>
                  </>
                ) : (
                  <p role="alert" className="text-sm font-semibold text-destructive">
                    အလျော့တွက်နှင့် လက်ခအပါအဝင် ကုန်ကျစရိတ်ထက် ငွေလက်ကျန် မလုံလောက်ပါ။ ရွှေချိန် ၀ ဟုသာ ပြမည့်အစား ငွေပမာဏနှင့် အခကြေးငွေများကို ပြန်စစ်ပါ။
                  </p>
                )}
                <div className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground space-y-1">
                  <p>အလျော့တွက်ခ: {formatMMK(result.wastageFee)} ကျပ်</p>
                  <p>လက်ခ: {formatMMK(result.laborFee)} ကျပ်</p>
                  <p>အခကြေးငွေဖြတ်ပြီး ငွေလက်ကျန်: {formatMMK(result.remainingCash)} ကျပ်</p>
                </div>
              </ResultBox>
            )}
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <NumberInput value={cashAmount} onChange={setCashAmount} label="လက်ရှိငွေသား (ကျပ်)" placeholder="1000000" />
              {pricePanel}
              <div>
                  <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည်</label>
                  <select value={purity} onChange={(e) => setPurity(e.target.value)}
                    className="w-full bg-input gold-ring rounded-lg p-3 text-foreground font-mono outline-none mt-1">
                    {[16, 15, 14.2, 14, 13, 12].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <input type="checkbox" checked={useWaste} onChange={(e) => setUseWaste(e.target.checked)} className="accent-primary w-4 h-4" />
                  <span className="text-sm text-muted-foreground">အလျော့တွက် ထည့်မည်</span>
                </div>
                {useWaste && <NumberInput value={wastageYway} onChange={setWastageYway} label="အလျော့ (ရွေး)" placeholder="1" />}
                <div className="flex items-center gap-3">
                  <input type="checkbox" checked={useLabor} onChange={(e) => setUseLabor(e.target.checked)} className="accent-primary w-4 h-4" />
                  <span className="text-sm text-muted-foreground">လက်ခ ထည့်မည်</span>
                </div>
                {useLabor && <NumberInput value={laborFee} onChange={setLaborFee} label="လက်ခ (ကျပ်)" placeholder="30000" />}
              </div>
            </div>
          </>
        );
      })()}

      {/* ===== ပေါင်း / နုတ် (Add/Subtract) ===== */}
      {subMenu === 'addSub' && (() => {
        const normalized = weights.map(normalizeWeight);
        const total = addSubMode === 'sub'
          ? (subtractWeights(normalized[0], normalized[1]) ?? emptyWeight())
          : addWeights(normalized);
        const subFailed = addSubMode === 'sub' && subtractWeights(normalized[0], normalized[1]) === null;
        return (
          <>
            <div className="flex gap-2">
              {(['add', 'sub'] as const).map(m => (
                <button key={m} onClick={() => { setAddSubMode(m); if (m === 'sub') setWeights([emptyWeight(), emptyWeight()]); }}
                  className={`flex-1 py-2 text-sm rounded-lg transition-colors ${addSubMode === m ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground gold-ring'}`}>
                  {m === 'add' ? '➕ ပေါင်း' : '➖ နုတ်'}
                </button>
              ))}
            </div>
            <ResultBox title={subFailed ? "တွက်ချက်မှု မအောင်မြင်ပါ" : "ရလဒ်"}>
              {subFailed
                ? <p role="alert" className="text-sm font-semibold text-destructive">⚠️ နုတ်မည့်ရွှေချိန်သည် ပထမရွှေချိန်ထက် များနေပါသည်။ အလေးချိန်များကို ပြန်စစ်ပါ။</p>
                : <p className="text-2xl font-bold text-primary font-mono">{formatWeight(total)}</p>}
            </ResultBox>
            {(addSubMode === 'sub' ? weights.slice(0, 2) : weights).map((w, i) => (
              <div key={i} className="bg-card rounded-xl p-4 gold-ring relative">
                {addSubMode === 'add' && weights.length > 2 && (
                  <button onClick={() => removeRow(i)} className="absolute top-3 right-3 text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button>
                )}
                <GoldWeightInput value={w} onChange={(v) => updateWeight(i, v)}
                  label={addSubMode === 'sub' ? (i === 0 ? 'ပထမ ရွှေချိန်' : 'နုတ်ရန် ရွှေချိန်') : `အလေးချိန် ${i + 1}`} />
              </div>
            ))}
            {addSubMode === 'add' && (
              <button onClick={addRow}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-primary/30 text-primary/70 hover:text-primary transition-colors text-sm">
                <Plus size={16} /> ထပ်ထည့်ရန်
              </button>
            )}
          </>
        );
      })()}

      {/* ===== လက်မအလိုက် ရွှေအလေးချိန် (Weight per Inch) ===== */}
      {subMenu === 'perInch' && (() => {
        const result = inches
          ? weightPerInch(
              parseFloat(inches),
              parseFloat(kyatPerInch) || 0,
              parseFloat(paePerInch) || 0,
              parseFloat(ywayPerInch) || 0,
              parseFloat(pointPerInch) || 0,
            )
          : null;
        // Length multiplier
        const tIn = parseFloat(targetInch) || 0;
        const rVal = parseFloat(ratioVal) || 0;
        const totalIn = tIn * rVal;
        const feet = Math.floor(totalIn / 12);
        const remIn = Number((totalIn % 12).toFixed(2));
        return (
          <>
            <h3 className="text-sm font-bold text-primary">⚖️ လက်မအလိုက် ရွှေအလေးချိန်</h3>
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <NumberInput value={inches} onChange={setInches} label="အရှည် (လက်မ)" placeholder="20" />
              <div className="grid grid-cols-2 gap-2">
                <NumberInput value={kyatPerInch} onChange={setKyatPerInch} label="၁လက်မစာ (ကျပ်)" placeholder="0" />
                <NumberInput value={paePerInch} onChange={setPaePerInch} label="၁လက်မစာ (ပဲ)" placeholder="0" />
                <NumberInput value={ywayPerInch} onChange={setYwayPerInch} label="၁လက်မစာ (ရွေး)" placeholder="0" />
                <NumberInput value={pointPerInch} onChange={setPointPerInch} label="၁လက်မစာ (ပွိုင့်)" placeholder="0" />
              </div>
            </div>
            {result && (
              <ResultBox title="စုစုပေါင်း ရွှေအလေးချိန်">
                <p className="text-2xl font-bold text-primary font-mono">{formatWeight(result)}</p>
                <p className="text-sm text-muted-foreground font-mono">စုစုပေါင်း {result.totalPts} Point</p>
              </ResultBox>
            )}

            <div className="border-t border-border my-2" />
            <h3 className="text-sm font-bold text-primary">📏 အချိုးကျ အလျားမြှောက်စက်</h3>
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <NumberInput value={targetInch} onChange={setTargetInch} label="မူလ လက်မ" placeholder="20" />
                <NumberInput value={ratioVal} onChange={setRatioVal} label="အချိုး" placeholder="7" />
              </div>
            </div>
            {tIn > 0 && rVal > 0 && (
              <ResultBox title="တွက်ချက်မှု ရလဒ်">
                <p className="text-2xl font-bold text-primary font-mono">{feet} ပေ {remIn} လက်မ</p>
                <p className="text-sm text-muted-foreground font-mono">စုစုပေါင်း {totalIn} လက်မ</p>
              </ResultBox>
            )}
          </>
        );
      })()}

      {/* ===== အထည်ယူ / အထည်အပ် (Take/Return) ===== */}
      {subMenu === 'takeReturn' && (() => {
        const diff = calculateGoldDifference(givenWeight, returnedWeight, wasteWeight);
        return (
          <>
            <ResultBox title="ခြားနားချက်">
              <p className="text-2xl font-bold text-primary font-mono">{formatWeight(diff)}</p>
              <p className={`text-sm font-bold ${
                diff.status === 'ပြန်ကျန်' ? 'text-green-500' :
                diff.status === 'ထပ်ပေးရန်' ? 'text-destructive' : 'text-foreground'
              }`}>
                {diff.status === 'ကိုက်ညီ' ? '✅ ကိုက်ညီပါသည်' : diff.status === 'ထပ်ပေးရန်' ? '⚠️ ထပ်ပေးရန် ရွှေလိုပါသည်' : 'ရွှေ ပြန်ကျန်ပါသည်'}
              </p>
            </ResultBox>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <GoldWeightInput value={givenWeight} onChange={setGivenWeight} label="💰 ပေးရွှေ" />
            </div>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <GoldWeightInput value={returnedWeight} onChange={setReturnedWeight} label="💍 ပြန်အပ်ရွှေ (အထည်)" />
            </div>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <GoldWeightInput value={wasteWeight} onChange={setWasteWeight} label="🔥 အလျော့တွက်" />
            </div>
          </>
        );
      })()}

      {/* ===== စိန်/ကျောက် (Gem) ===== */}
      {subMenu === 'gem' && (() => {
        const c = parseFloat(carat) || 0;
        const result = c > 0 ? gemToGoldUnits(c) : null;
        return (
          <>
            <div className="bg-card rounded-xl p-4 gold-ring">
              <NumberInput value={carat} onChange={setCarat} label="ကာရက် (Carat)" placeholder="1.5" />
            </div>
            {result && (
              <ResultBox title="ကျောက်ဒြပ်ထုနှင့် ညီမျှသော ရွှေချိန်">
                <p className="text-2xl font-bold text-primary font-mono">{formatWeight(result)}</p>
                <p className="text-sm text-muted-foreground font-mono">{result.grams.toFixed(3)} ဂရမ် (၁ ကာရက် = ၀.၂ ဂရမ်)</p>
                <p className="text-xs text-amber-500">ဤရလဒ်သည် ကျောက်၏ ဒြပ်ထုကို ရွှေချိန်ယူနစ်ဖြင့် ပြောင်းပြထားခြင်းသာဖြစ်ပြီး ကျောက်၏တန်ဖိုး၊ ရွှေသန့်စင်မှု သို့မဟုတ် ရွှေဈေးနှုန်းကို မဆိုလိုပါ။</p>
                <p className="text-xs text-muted-foreground">ရတီပြောင်းလဲမှုကို ဆိုင်သုံးစံနှုန်း အတည်ပြုပြီးမှ ထည့်သွင်းအသုံးပြုနိုင်ပါသည်။</p>
              </ResultBox>
            )}
          </>
        );
      })()}

      {/* ===== ဖယောင်း (Wax to Gold) ===== */}
      {subMenu === 'wax' && (() => {
        const ww = parseFloat(waxWeight) || 0;
        const factor = parseFloat(waxFactor);
        const baseGrams = ww > 0 && Number.isFinite(factor) && factor > 0 ? waxToGoldWithFactor(ww, factor) : null;
        const sprueGrams = baseGrams !== null ? baseGrams * 1.15 : null;
        return (
          <>
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <NumberInput value={waxWeight} onChange={setWaxWeight} label="ဖယောင်းအလေးချိန် (Gram)" placeholder="5" />
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည်</label>
                <select value={waxPaeYe} onChange={(e) => { const selected = e.target.value; setWaxPaeYe(selected); const suggestedFactors: Record<string, string> = { '12': '13.5', '13': '14.0', '14': '14.5', '14.2': '14.6', '15': '15.0', '15.2': '15.2', '16': '15.8' }; const previousSuggestion = suggestedFactors[waxPaeYe] ?? ''; const nextSuggestion = suggestedFactors[selected] ?? ''; if (!waxFactor || waxFactor === previousSuggestion) setWaxFactor(nextSuggestion); }}
                  className="w-full bg-input gold-ring rounded-lg p-3 text-foreground font-mono outline-none mt-1">
                  {[12, 13, 14, 14.2, 15, 15.2, 16].map(v => <option key={v} value={v}>{v} ပဲရည်</option>)}
                </select>
              </div>
              <NumberInput value={waxFactor} onChange={setWaxFactor} label="အကြံပြု Factor (ကိုယ်တိုင်အတည်ပြုပြင်ရန်) · ရွှေဂရမ် / ဖယောင်းဂရမ်" placeholder="14.5" />
              <p className="text-xs text-muted-foreground">ပဲရည်ရွေးချယ်လျှင် ဥပမာ factor တစ်ခုကို အလိုအလျောက် ဖြည့်ပေးသည်။ အဲဒီတန်ဖိုးသည် စံနှုန်းမဟုတ်ပါ—ကိုယ့်ဆိုင်၏ စမ်းသပ်/မှတ်တမ်းတင်ထားသော factor ဖြင့် ပြန်အတည်ပြုပြင်ပါ။</p>
            </div>
            {baseGrams !== null && sprueGrams !== null && (
              <ResultBox title="ရွှေချိန် ခန့်မှန်းချက်">
                <p className="text-sm text-muted-foreground">အသားတင်: <span className="text-foreground font-mono">{baseGrams.toFixed(2)} ဂရမ်</span></p>
                <p className="text-sm text-muted-foreground">Sprue 15% ပါ:</p>
                <p className="text-2xl font-bold text-primary font-mono">{sprueGrams.toFixed(2)} ဂရမ်</p>
              </ResultBox>
            )}
            <p className="text-xs text-muted-foreground px-1">
              ⚠️ မူလ factor များသည် အတည်ပြုထားသော မြန်မာ့စံနှုန်းမဟုတ်ပါ။ ဆိုင်အလိုက် alloy၊ casting loss နှင့် process မတူနိုင်သဖြင့် ရလဒ်ကို ခန့်မှန်းချက်အဖြစ်သာ သုံးပါ။
            </p>
          </>
        );
      })()}

      {/* ===== ကာရက်မှ ရတီဈေး (Rati Price) ===== */}
      {subMenu === 'ratiPrice' && (() => {
        const c = parseFloat(ratiCarat) || 0;
        const p = parseFloat(pricePerRati) || 0;
        const rattiFactor = parseFloat(rattiPerCarat);
        const result = c > 0 && p > 0 && Number.isFinite(rattiFactor) && rattiFactor > 0
          ? calculateRatiPrice(c, p, rattiFactor) : null;
        return (
          <>
            <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
              <NumberInput value={ratiCarat} onChange={setRatiCarat} label="ကာရက် (ct)" placeholder="5" />
              <NumberInput value={pricePerRati} onChange={setPricePerRati} label="တစ်ရတီဈေးနှုန်း (ကျပ်)" placeholder="15000" />
              <NumberInput value={rattiPerCarat} onChange={setRattiPerCarat} label="၁ ကာရက်လျှင် ရတီ (ဆိုင်စံနှုန်း)" placeholder="ဆိုင်မှ အတည်ပြုထားသောနှုန်း" />
            </div>
            {!result && (
              <p className="text-xs text-muted-foreground px-1">ကာရက်မှ ရတီသို့ ပြောင်းရန် ဆိုင်၏ ရတီစံနှုန်းကို ထည့်သွင်းအတည်ပြုပါ။</p>
            )}
            {result && (
              <ResultBox title="ရလဒ်">
                <p className="text-lg text-foreground font-mono">{result.ratiTotal.toFixed(2)} ရတီ</p>
                <p className="text-2xl font-bold text-primary font-mono">{formatMMK(result.totalPrice)} ကျပ်</p>
              </ResultBox>
            )}
          </>
        );
      })()}

      <AppFooter />
    </div>
  );
}
