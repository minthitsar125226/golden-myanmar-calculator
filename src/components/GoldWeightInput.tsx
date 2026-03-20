import { useState, useRef, useCallback } from 'react';
import type { GoldWeight } from '@/lib/goldUtils';
import { NumericKeypad } from './NumericKeypad';

interface Props {
  value: GoldWeight;
  onChange: (w: GoldWeight) => void;
  label?: string;
}

const units = [
  { key: 'kyat' as const, label: 'ကျပ်', abbr: 'K' },
  { key: 'pae' as const, label: 'ပဲ', abbr: 'P' },
  { key: 'yway' as const, label: 'ရွေး', abbr: 'Y' },
  { key: 'point' as const, label: 'ပွိုင့်', abbr: 'Pt' },
];

export function GoldWeightInput({ value, onChange, label }: Props) {
  const [activeField, setActiveField] = useState<keyof GoldWeight | null>(null);
  const [fieldText, setFieldText] = useState<Record<string, string>>({});

  const handleFieldTap = (key: keyof GoldWeight) => {
    setActiveField(key);
    setFieldText((prev) => ({ ...prev, [key]: String(value[key] || '') }));
  };

  const handleKey = useCallback((digit: string) => {
    if (!activeField) return;
    setFieldText((prev) => {
      const current = prev[activeField] || '';
      const next = current + digit;
      const num = parseFloat(next);
      if (isNaN(num) || num < 0) return prev;
      onChange({ ...value, [activeField]: num });
      return { ...prev, [activeField]: next };
    });
  }, [activeField, value, onChange]);

  const handleBackspace = useCallback(() => {
    if (!activeField) return;
    setFieldText((prev) => {
      const current = prev[activeField] || '';
      const next = current.slice(0, -1);
      const num = next === '' ? 0 : parseFloat(next);
      onChange({ ...value, [activeField]: isNaN(num) ? 0 : num });
      return { ...prev, [activeField]: next };
    });
  }, [activeField, value, onChange]);

  const handleClear = useCallback(() => {
    if (!activeField) return;
    onChange({ ...value, [activeField]: 0 });
    setFieldText((prev) => ({ ...prev, [activeField]: '' }));
  }, [activeField, value, onChange]);

  const handleChange = (key: keyof GoldWeight, val: string) => {
    const num = val === '' ? 0 : parseFloat(val);
    if (isNaN(num) || num < 0) return;
    onChange({ ...value, [key]: num });
  };

  return (
    <div className="space-y-2">
      {label && (
        <p className="text-xs uppercase tracking-widest text-primary/60 font-medium">{label}</p>
      )}
      <div className="grid grid-cols-4 gap-2">
        {units.map(({ key, label: uLabel, abbr }) => (
          <div key={key} className="flex flex-col gap-1">
            <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium text-center">
              {uLabel} ({abbr})
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={value[key] || ''}
              onChange={(e) => handleChange(key, e.target.value)}
              onFocus={() => handleFieldTap(key)}
              placeholder="0"
              className={`w-full bg-input border-none gold-ring focus:ring-2 focus:ring-primary/50 rounded-lg p-3 text-foreground text-lg text-center font-mono transition-all outline-none ${
                activeField === key ? 'ring-2 ring-primary/50' : ''
              }`}
            />
          </div>
        ))}
      </div>
      {activeField && (
        <NumericKeypad
          onKey={handleKey}
          onBackspace={handleBackspace}
          onClear={handleClear}
          showDot={activeField === 'point'}
        />
      )}
    </div>
  );
}
