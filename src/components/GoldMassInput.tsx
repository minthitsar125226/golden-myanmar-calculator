import { useEffect, useMemo, useState } from 'react';
import { fromGrams, fromTotalPoints, toGrams, toTotalPoints, type GramStandard, type GoldWeight } from '@/lib/goldUtils';

type MassUnit = 'gram' | 'myanmar';
interface Props {
  label: string;
  valueGrams: number;
  onChange: (grams: number) => void;
  gramStandard?: GramStandard;
  showStandardSelect?: boolean;
  step?: string;
}
const fields: Array<{ key: keyof GoldWeight; label: string }> = [
  { key: 'kyat', label: 'ကျပ်' },
  { key: 'pae', label: 'ပဲ' },
  { key: 'yway', label: 'ရွေး' },
  { key: 'point', label: 'ပွိုင့်' },
];
export function GoldMassInput({ label, valueGrams, onChange, gramStandard: initialStandard = 'old', showStandardSelect = true, step = '0.001' }: Props) {
  const [unit, setUnit] = useState<MassUnit>('gram');
  const [standard, setStandard] = useState<GramStandard>(initialStandard);
  useEffect(() => setStandard(initialStandard), [initialStandard]);
  const weight = useMemo(() => fromGrams(Math.max(0, Number.isFinite(valueGrams) ? valueGrams : 0), standard), [valueGrams, standard]);
  const updateField = (key: keyof GoldWeight, text: string) => {
    const next = { ...weight, [key]: text === '' ? 0 : Number(text) };
    if (Object.values(next).some(v => !Number.isFinite(v) || v < 0)) return;
    onChange(toGrams(fromTotalPoints(toTotalPoints(next)), standard));
  };
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="အလေးချိန်ယူနစ်ရွေးရန်">
        <button type="button" aria-pressed={unit === 'gram'} onClick={() => setUnit('gram')} className={`rounded-md px-2.5 py-1 text-[10px] ${unit === 'gram' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}>ဂရမ်</button>
        <button type="button" aria-pressed={unit === 'myanmar'} onClick={() => setUnit('myanmar')} className={`rounded-md px-2.5 py-1 text-[10px] ${unit === 'myanmar' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}>ကျပ်/ပဲ/ရွေး/ပွိုင့်</button>
      </div>
    </div>
    {showStandardSelect && <label className="flex items-center gap-2 text-[10px] text-muted-foreground">
      <span>၁ ကျပ်သား ဂရမ်စံ</span>
      <select value={standard} onChange={e => setStandard(e.target.value as GramStandard)} className="rounded-md bg-muted px-2 py-1">
        <option value="old">16.606 g</option><option value="new">16.329 g</option>
      </select>
    </label>}
    {unit === 'gram' ? <input aria-label={label + ' ဂရမ်'} type="number" min="0" step={step} value={valueGrams || ''} onChange={e => {
      const next = e.target.value === '' ? 0 : Number(e.target.value);
      if (Number.isFinite(next) && next >= 0) onChange(next);
    }} className="w-full rounded-lg bg-muted p-2.5 font-mono text-sm"/> :
    <div className="grid grid-cols-4 gap-1.5">
      {fields.map(field => <label key={field.key} className="min-w-0 space-y-1">
        <span className="block text-center text-[10px] text-muted-foreground">{field.label}</span>
        <input aria-label={label + ' ' + field.label} type="number" min="0" step={field.key === 'point' ? '0.1' : '1'} value={weight[field.key] || ''} onChange={e => updateField(field.key, e.target.value)} className="w-full min-w-0 rounded-lg bg-muted p-2 text-center font-mono text-xs"/>
      </label>)}
    </div>}
    <p className="text-[10px] text-muted-foreground">တန်ဖိုးသိမ်းဆည်းမှု — {valueGrams.toFixed(4)} g · {weight.kyat} ကျပ် {weight.pae} ပဲ {weight.yway} ရွေး {weight.point.toFixed(1)} ပွိုင့်</p>
  </div>;
}
