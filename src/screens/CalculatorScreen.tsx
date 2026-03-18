import { useState } from 'react';
import { GoldWeightInput } from '@/components/GoldWeightInput';
import {
  emptyWeight,
  addWeights,
  subtractWeights,
  toGrams,
  calculatePrice,
  formatWeight,
  formatMMK,
  normalizeWeight,
  goldToMoney,
  cashToGold,
  calculateGoldDifference,
  gemToGoldUnits,
  fromGramsOld,
  fromGramsNew,
  weightPerInch,
  waxToGold,
  fromTotalPoints,
  type GoldWeight,
  type GoldDifferenceResult,
} from '@/lib/goldUtils';
import { Plus, Trash2 } from 'lucide-react';

type Mode = 'add' | 'subtract' | 'price' | 'gram' | 'goldToMoney' | 'cashToGold' | 'difference' | 'gem' | 'wax' | 'perInch';

export function CalculatorScreen() {
  const [mode, setMode] = useState<Mode>('add');
  const [weights, setWeights] = useState<GoldWeight[]>([emptyWeight(), emptyWeight()]);
  const [marketPrice, setMarketPrice] = useState('');
  const [purity, setPurity] = useState('16');
  const [wastage, setWastage] = useState<GoldWeight>(emptyWeight());

  // Cash to gold
  const [cashAmount, setCashAmount] = useState('');
  const [wastageYway, setWastageYway] = useState('');
  const [laborFee, setLaborFee] = useState('');
  const [paeyayValue, setPaeyayValue] = useState('16');
  const [useWaste, setUseWaste] = useState(true);
  const [useLabor, setUseLabor] = useState(true);

  // Gold difference
  const [givenWeight, setGivenWeight] = useState<GoldWeight>(emptyWeight());
  const [returnedWeight, setReturnedWeight] = useState<GoldWeight>(emptyWeight());
  const [wasteWeight, setWasteWeight] = useState<GoldWeight>(emptyWeight());

  // Gem
  const [carat, setCarat] = useState('');

  // Gram converter
  const [grams, setGrams] = useState('');

  // Wax
  const [waxWeight, setWaxWeight] = useState('');
  const [waxPaeYe, setWaxPaeYe] = useState('14');

  // Per inch
  const [inches, setInches] = useState('');
  const [ywayPerInch, setYwayPerInch] = useState('');
  const [pointPerInch, setPointPerInch] = useState('');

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

  const normalized = weights.map(normalizeWeight);
  const total =
    mode === 'subtract'
      ? (subtractWeights(normalized[0], normalized[1]) ?? emptyWeight())
      : addWeights(normalized);

  const totalGrams = toGrams(total);
  const price = marketPrice ? calculatePrice(total, parseFloat(marketPrice)) : 0;

  const modes: { id: Mode; label: string }[] = [
    { id: 'add', label: 'ပေါင်း' },
    { id: 'subtract', label: 'နုတ်' },
    { id: 'price', label: 'ဈေးတွက်' },
    { id: 'gram', label: 'ဂရမ်' },
    { id: 'goldToMoney', label: 'ရွှေ→ငွေ' },
    { id: 'cashToGold', label: 'ငွေ→ရွှေ' },
    { id: 'difference', label: 'ခြားနားချက်' },
    { id: 'gem', label: 'ကျောက်' },
    { id: 'wax', label: 'ဖယောင်း' },
    { id: 'perInch', label: 'လက်မ' },
  ];

  // Compute results for each mode
  const goldToMoneyResult = mode === 'goldToMoney' && marketPrice
    ? goldToMoney(weights[0], wastage, parseFloat(marketPrice), parseFloat(purity))
    : 0;

  const cashToGoldResult = mode === 'cashToGold' && cashAmount && marketPrice
    ? cashToGold(
        parseFloat(cashAmount),
        parseFloat(marketPrice),
        parseFloat(wastageYway) || 0,
        parseFloat(laborFee) || 0,
        parseFloat(paeyayValue),
        useWaste,
        useLabor
      )
    : null;

  const differenceResult: GoldDifferenceResult | null = mode === 'difference'
    ? calculateGoldDifference(givenWeight, returnedWeight, wasteWeight)
    : null;

  const gemResult = mode === 'gem' && carat ? gemToGoldUnits(parseFloat(carat)) : null;

  const gramResultOld = mode === 'gram' && grams ? fromGramsOld(parseFloat(grams)) : null;
  const gramResultNew = mode === 'gram' && grams ? fromGramsNew(parseFloat(grams)) : null;

  const waxResult = mode === 'wax' && waxWeight
    ? waxToGold(parseFloat(waxWeight), parseFloat(waxPaeYe))
    : null;

  const perInchResult = mode === 'perInch' && inches
    ? weightPerInch(parseFloat(inches), parseFloat(ywayPerInch) || 0, parseFloat(pointPerInch) || 0)
    : null;

  return (
    <div className="px-4 pb-28 space-y-4">
      {/* Mode tabs - scrollable */}
      <div className="flex gap-1 bg-card rounded-xl p-1 overflow-x-auto no-scrollbar">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMode(m.id);
              if (m.id === 'subtract') setWeights([emptyWeight(), emptyWeight()]);
            }}
            className={`flex-shrink-0 py-2 px-3 text-xs font-medium rounded-lg transition-colors ${
              mode === m.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* === ADD / SUBTRACT === */}
      {(mode === 'add' || mode === 'subtract') && (
        <>
          <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">ရလဒ်</p>
            <p className="text-2xl font-bold text-primary font-mono">{formatWeight(total)}</p>
            <p className="text-sm text-muted-foreground font-mono">{totalGrams.toFixed(3)} ဂရမ်</p>
            {mode === 'subtract' && subtractWeights(normalized[0], normalized[1]) === null && (
              <p className="text-sm text-destructive">ပထမအလေးချိန်က ပိုနည်းနေပါသည်</p>
            )}
          </div>

          {(mode === 'subtract' ? weights.slice(0, 2) : weights).map((w, i) => (
            <div key={i} className="bg-card rounded-xl p-4 gold-ring relative">
              {mode !== 'subtract' && weights.length > 2 && (
                <button
                  onClick={() => removeRow(i)}
                  className="absolute top-3 right-3 text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              )}
              <GoldWeightInput
                value={w}
                onChange={(v) => updateWeight(i, v)}
                label={
                  mode === 'subtract'
                    ? i === 0 ? 'အလေးချိန် (က)' : 'နုတ်ရန် (ခ)'
                    : `အလေးချိန် ${i + 1}`
                }
              />
            </div>
          ))}

          {mode !== 'subtract' && (
            <button
              onClick={addRow}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-primary/30 text-primary/70 hover:text-primary hover:border-primary/50 transition-colors text-sm"
            >
              <Plus size={16} /> အလေးချိန် ထပ်ထည့်ရန်
            </button>
          )}
        </>
      )}

      {/* === PRICE === */}
      {mode === 'price' && (
        <>
          <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">ရလဒ်</p>
            <p className="text-2xl font-bold text-primary font-mono">{formatWeight(total)}</p>
            {price > 0 && (
              <p className="text-lg font-bold text-foreground font-mono">{formatMMK(price)} ကျပ်</p>
            )}
          </div>

          <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">
              ဈေးနှုန်း (၁ ကျပ်သား)
            </label>
            <input
              type="number"
              value={marketPrice}
              onChange={(e) => setMarketPrice(e.target.value)}
              placeholder="e.g. 4500000"
              className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg font-mono outline-none"
            />
          </div>

          {weights.map((w, i) => (
            <div key={i} className="bg-card rounded-xl p-4 gold-ring relative">
              {weights.length > 2 && (
                <button onClick={() => removeRow(i)} className="absolute top-3 right-3 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash2 size={14} />
                </button>
              )}
              <GoldWeightInput value={w} onChange={(v) => updateWeight(i, v)} label={`အလေးချိန် ${i + 1}`} />
            </div>
          ))}
          <button
            onClick={addRow}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-primary/30 text-primary/70 hover:text-primary hover:border-primary/50 transition-colors text-sm"
          >
            <Plus size={16} /> ထပ်ထည့်ရန်
          </button>
        </>
      )}

      {/* === GRAM CONVERTER === */}
      {mode === 'gram' && (
        <>
          <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ဂရမ် ထည့်ပါ</label>
            <input
              type="number"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              placeholder="e.g. 50"
              className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg font-mono outline-none"
            />
          </div>

          {gramResultOld && (
            <div className="bg-card rounded-xl p-4 gold-glow space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ချိန်စနစ်ဟောင်း (16.606g/ကျပ်)</p>
              <p className="text-xl font-bold text-primary font-mono">{formatWeight(gramResultOld)}</p>
            </div>
          )}
          {gramResultNew && (
            <div className="bg-card rounded-xl p-4 gold-ring space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ချိန်စနစ်သစ် (16.329g/ကျပ်)</p>
              <p className="text-xl font-bold text-primary font-mono">{formatWeight(gramResultNew)}</p>
            </div>
          )}
        </>
      )}

      {/* === GOLD TO MONEY === */}
      {mode === 'goldToMoney' && (
        <>
          <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">စုစုပေါင်းတန်ဖိုး</p>
            <p className="text-2xl font-bold text-primary font-mono">{formatMMK(goldToMoneyResult)} ကျပ်</p>
          </div>

          <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ဈေးနှုန်း (၁ ကျပ်သား)</label>
                <input type="number" value={marketPrice} onChange={(e) => setMarketPrice(e.target.value)} placeholder="4500000"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည် (Purity)</label>
                <input type="number" value={purity} onChange={(e) => setPurity(e.target.value)} placeholder="16"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl p-4 gold-ring">
            <GoldWeightInput value={weights[0]} onChange={(v) => updateWeight(0, v)} label="ရွှေအလေးချိန်" />
          </div>
          <div className="bg-card rounded-xl p-4 gold-ring">
            <GoldWeightInput value={wastage} onChange={setWastage} label="အလျော့တွက် (Wastage)" />
          </div>
        </>
      )}

      {/* === CASH TO GOLD === */}
      {mode === 'cashToGold' && (
        <>
          {cashToGoldResult && (
            <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ရရှိမည့် ရွှေအလေးချိန်</p>
              <p className="text-2xl font-bold text-primary font-mono">{formatWeight(cashToGoldResult)}</p>
            </div>
          )}

          <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ငွေပမာဏ</label>
              <input type="number" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} placeholder="1000000"
                className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ဈေးနှုန်း (၁ ကျပ်သား)</label>
                <input type="number" value={marketPrice} onChange={(e) => setMarketPrice(e.target.value)} placeholder="4500000"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည်</label>
                <input type="number" value={paeyayValue} onChange={(e) => setPaeyayValue(e.target.value)} placeholder="16"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={useWaste} onChange={(e) => setUseWaste(e.target.checked)} className="accent-primary" />
                <label className="text-xs text-muted-foreground">အလျော့ (ရွေး)</label>
                {useWaste && (
                  <input type="number" value={wastageYway} onChange={(e) => setWastageYway(e.target.value)} placeholder="0"
                    className="w-16 bg-input gold-ring rounded-lg p-2 text-foreground font-mono outline-none text-sm" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={useLabor} onChange={(e) => setUseLabor(e.target.checked)} className="accent-primary" />
                <label className="text-xs text-muted-foreground">လုပ်ခ</label>
                {useLabor && (
                  <input type="number" value={laborFee} onChange={(e) => setLaborFee(e.target.value)} placeholder="0"
                    className="w-16 bg-input gold-ring rounded-lg p-2 text-foreground font-mono outline-none text-sm" />
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* === GOLD DIFFERENCE === */}
      {mode === 'difference' && (
        <>
          {differenceResult && (
            <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ခြားနားချက်</p>
              <p className="text-2xl font-bold text-primary font-mono">{formatWeight(differenceResult)}</p>
              <p className={`text-sm font-bold ${
                differenceResult.status === 'ပိုအပ်' ? 'text-green-500' :
                differenceResult.status === 'လိုအပ်' ? 'text-destructive' : 'text-foreground'
              }`}>
                {differenceResult.status}
              </p>
            </div>
          )}

          <div className="bg-card rounded-xl p-4 gold-ring">
            <GoldWeightInput value={givenWeight} onChange={setGivenWeight} label="ပေးအပ်ရွှေ" />
          </div>
          <div className="bg-card rounded-xl p-4 gold-ring">
            <GoldWeightInput value={returnedWeight} onChange={setReturnedWeight} label="ပြန်အပ်ရွှေ (အထည်)" />
          </div>
          <div className="bg-card rounded-xl p-4 gold-ring">
            <GoldWeightInput value={wasteWeight} onChange={setWasteWeight} label="အလျော့တွက်" />
          </div>
        </>
      )}

      {/* === GEM / CARAT === */}
      {mode === 'gem' && (
        <>
          <div className="bg-card rounded-xl p-4 gold-ring space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ကာရက် (Carat)</label>
            <input type="number" value={carat} onChange={(e) => setCarat(e.target.value)} placeholder="e.g. 1.5"
              className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg font-mono outline-none" />
          </div>

          {gemResult && (
            <div className="bg-card rounded-xl p-4 gold-glow space-y-2">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ရွှေအလေးချိန်အဖြစ်</p>
              <p className="text-2xl font-bold text-primary font-mono">{formatWeight(gemResult)}</p>
              <p className="text-sm text-muted-foreground font-mono">{gemResult.ratti} ရတီ</p>
            </div>
          )}
        </>
      )}

      {/* === WAX TO GOLD === */}
      {mode === 'wax' && (
        <>
          <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ဖယောင်းအလေးချိန် (ဂရမ်)</label>
              <input type="number" value={waxWeight} onChange={(e) => setWaxWeight(e.target.value)} placeholder="e.g. 5"
                className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg font-mono outline-none mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပဲရည်</label>
              <select value={waxPaeYe} onChange={(e) => setWaxPaeYe(e.target.value)}
                className="w-full bg-input gold-ring rounded-lg p-3 text-foreground font-mono outline-none mt-1">
                {[12, 13, 14, 14.2, 15, 15.2, 16].map(v => (
                  <option key={v} value={v}>{v} ပဲရည်</option>
                ))}
              </select>
            </div>
          </div>

          {waxResult !== null && (
            <div className="bg-card rounded-xl p-4 gold-glow space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">ရွှေအလေးချိန် (ဂရမ်)</p>
              <p className="text-2xl font-bold text-primary font-mono">{waxResult.toFixed(2)} ဂရမ်</p>
            </div>
          )}
        </>
      )}

      {/* === WEIGHT PER INCH === */}
      {mode === 'perInch' && (
        <>
          <div className="bg-card rounded-xl p-4 gold-ring space-y-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">လက်မ အရေအတွက်</label>
              <input type="number" value={inches} onChange={(e) => setInches(e.target.value)} placeholder="e.g. 20"
                className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ရွေး / လက်မ</label>
                <input type="number" value={ywayPerInch} onChange={(e) => setYwayPerInch(e.target.value)} placeholder="0"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-primary/60 font-medium">ပွိုင့် / လက်မ</label>
                <input type="number" value={pointPerInch} onChange={(e) => setPointPerInch(e.target.value)} placeholder="0"
                  className="w-full bg-input gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground font-mono outline-none mt-1" />
              </div>
            </div>
          </div>

          {perInchResult && (
            <div className="bg-card rounded-xl p-4 gold-glow space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest">စုစုပေါင်း အလေးချိန်</p>
              <p className="text-2xl font-bold text-primary font-mono">{formatWeight(perInchResult)}</p>
              <p className="text-sm text-muted-foreground font-mono">စုစုပေါင်း {perInchResult.totalPts} ပွိုင့်</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
