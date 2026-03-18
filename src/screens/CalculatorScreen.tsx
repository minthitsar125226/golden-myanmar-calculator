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
  type GoldWeight,
} from '@/lib/goldUtils';
import { Plus, Minus, Trash2 } from 'lucide-react';

type Mode = 'add' | 'subtract' | 'price' | 'gram';

export function CalculatorScreen() {
  const [mode, setMode] = useState<Mode>('add');
  const [weights, setWeights] = useState<GoldWeight[]>([emptyWeight(), emptyWeight()]);
  const [marketPrice, setMarketPrice] = useState('');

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
      ? subtractWeights(normalized[0], normalized[1])
      : addWeights(normalized);

  const grams = toGrams(total);
  const price = marketPrice ? calculatePrice(total, parseFloat(marketPrice)) : 0;

  const modes: { id: Mode; label: string }[] = [
    { id: 'add', label: 'ပေါင်း' },
    { id: 'subtract', label: 'နုတ်' },
    { id: 'price', label: 'ဈေးတွက်' },
    { id: 'gram', label: 'ဂရမ်' },
  ];

  return (
    <div className="px-4 pb-28 space-y-4">
      {/* Mode tabs */}
      <div className="flex gap-1 bg-card rounded-xl p-1">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMode(m.id);
              if (m.id === 'subtract') setWeights([emptyWeight(), emptyWeight()]);
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors ${
              mode === m.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Sticky result */}
      <div className="sticky top-0 z-10 bg-card rounded-xl p-4 gold-glow space-y-1">
        <p className="text-xs text-muted-foreground uppercase tracking-widest">ရလဒ်</p>
        <p className="text-2xl font-bold text-primary font-mono">{formatWeight(total)}</p>
        <p className="text-sm text-muted-foreground font-mono">{grams.toFixed(3)} ဂရမ်</p>
        {(mode === 'price' && price > 0) && (
          <p className="text-lg font-bold text-foreground font-mono">
            {formatMMK(price)} ကျပ်
          </p>
        )}
      </div>

      {/* Market price input */}
      {mode === 'price' && (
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
      )}

      {/* Weight inputs */}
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
                ? i === 0
                  ? 'အလေးချိန် (က)'
                  : 'နုတ်ရန် (ခ)'
                : `အလေးချိန် ${i + 1}`
            }
          />
        </div>
      ))}

      {/* Add/subtract controls */}
      {mode !== 'subtract' && (
        <button
          onClick={addRow}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-primary/30 text-primary/70 hover:text-primary hover:border-primary/50 transition-colors text-sm"
        >
          <Plus size={16} /> အလေးချိန် ထပ်ထည့်ရန်
        </button>
      )}
    </div>
  );
}
