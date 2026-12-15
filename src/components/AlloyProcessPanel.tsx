import { useMemo, useState } from 'react';
import {
  calculateAlloyBlend, calculateProcessLoss, calculateRequiredInputMass,
  finenessToKarat, finenessToMyanmarPae, karatToFineness, myanmarPaeToFineness,
} from '@/lib/alloyCalculations';
import { type GramStandard } from '@/lib/goldUtils';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';
import { GoldMassInput } from '@/components/GoldMassInput';

type Scale = 'pae' | 'karat';
function Field({ label, value, onChange, step = '0.01' }: { label: string; value: string; onChange: (v: string) => void; step?: string }) {
  return <label className="block min-w-0 space-y-1">
    <span className="text-xs text-muted-foreground">{label}</span>
    <input type="number" min="0" step={step} inputMode="decimal" value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full rounded-lg bg-muted p-3 font-mono text-sm outline-none focus:ring-1 focus:ring-primary" />
  </label>;
}
function mass(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function fineness(value: string, scale: Scale): number | null {
  if (!value.trim()) return null;
  const n = Number(value), max = scale === 'pae' ? 16 : 24;
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return scale === 'pae' ? myanmarPaeToFineness(n) : karatToFineness(n);
}
function purityLabel(value: number, scale: Scale): string {
  return scale === 'pae' ? `${finenessToMyanmarPae(value).toFixed(3)} ပဲရည်` : `${finenessToKarat(value).toFixed(3)} K`;
}
function nonNegative(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function AlloyProcessPanel() {
  const [scale, setScale] = useState<Scale>('pae');
  const [existingMass, setExistingMass] = useState('10');
  const [existingPurity, setExistingPurity] = useState('15');
  const [additionPurity, setAdditionPurity] = useState('0');
  const [targetPurity, setTargetPurity] = useState('14');

  const [gramStandard, setGramStandard] = useState<GramStandard>('old');

  const [inputMass, setInputMass] = useState('10');
  const [lossPercent, setLossPercent] = useState('3');
  const [finishedTarget, setFinishedTarget] = useState('10');

  const blend = useMemo(() => {
    const m = mass(existingMass), p1 = fineness(existingPurity, scale);
    const p2 = fineness(additionPurity, scale), pt = fineness(targetPurity, scale);
    if (m === null || p1 === null || p2 === null || pt === null) return null;
    try { return { result: calculateAlloyBlend({ existingMassGrams: m, existingPurity: p1, additionPurity: p2, targetPurity: pt }), m, p1, p2, pt }; }
    catch { return null; }
  }, [existingMass, existingPurity, additionPurity, targetPurity, scale]);

  const loss = useMemo(() => {
    const m = mass(inputMass), r = Number(lossPercent);
    if (m === null || !lossPercent.trim() || !Number.isFinite(r) || r < 0 || r >= 100) return null;
    return calculateProcessLoss(m, r);
  }, [inputMass, lossPercent]);
  const required = useMemo(() => {
    const m = mass(finishedTarget), r = Number(lossPercent);
    if (m === null || !lossPercent.trim() || !Number.isFinite(r) || r < 0 || r >= 100) return null;
    return calculateRequiredInputMass(m, r);
  }, [finishedTarget, lossPercent]);

  return <div className="space-y-4 border-t border-border pt-4">
    <div>
      <h3 className="text-sm font-bold text-primary">၁။ ရွှေရည်ချိန်ညှိခြင်း</h3>
      <p className="mt-1 text-xs text-muted-foreground">ရှိပြီးသားရွှေထဲသို့ သတ်မှတ်ပဲရည်ရှိသော သတ္တုကို ပေါင်းထည့်၍ ရည်မှန်းပဲရည်ရောက်ရန် လိုအပ်သောအလေးချိန်ကို တွက်ပါ။</p>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => setScale('pae')} aria-pressed={scale === 'pae'}
        className={`rounded-lg py-2 text-xs ${scale === 'pae' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>မြန်မာ ၁၆ ပဲရည်</button>
      <button type="button" onClick={() => setScale('karat')} aria-pressed={scale === 'karat'}
        className={`rounded-lg py-2 text-xs ${scale === 'karat' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>နိုင်ငံတကာ ၂၄ ကာရက်</button>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <GoldMassInput label="ရှိပြီးသားရွှေအလေးချိန်" valueGrams={Number(existingMass) || 0} onChange={v => setExistingMass(String(v))} gramStandard={gramStandard} showStandardSelect={false}/>
      <Field label={scale === 'pae' ? 'ရှိပြီးသား ပဲရည် (0–16)' : 'ရှိပြီးသား ကာရက် (0–24)'} value={existingPurity} onChange={setExistingPurity} />
      <Field label={scale === 'pae' ? 'ထည့်မည့်သတ္တု ပဲရည်' : 'ထည့်မည့်သတ္တု ကာရက်'} value={additionPurity} onChange={setAdditionPurity} />
      <Field label={scale === 'pae' ? 'ရည်မှန်း ပဲရည်' : 'ရည်မှန်း ကာရက်'} value={targetPurity} onChange={setTargetPurity} />
    </div>
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="text-xs text-muted-foreground">ရောစပ်ရန်လိုအပ်သော ထည့်မည့်သတ္တုအလေးချိန်</p>
      <p className="font-mono text-2xl font-bold text-primary">{blend ? `${formatMassWithMyanmar(blend.result.additionMassGrams, gramStandard)}` : 'တန်ဖိုးမမှန်ပါ / မရောက်နိုင်သော ပဲရည်'}</p>
      {blend && <>
        <p className="mt-2 text-xs text-muted-foreground">ရောစပ်ပြီး စုစုပေါင်းအလေးချိန်</p>
        <p className="font-mono text-lg font-semibold">{formatMassWithMyanmar(blend.result.finalMassGrams, gramStandard)}</p>
        <p className="mt-2 text-[11px] text-muted-foreground">လက်ရှိ {purityLabel(blend.p1, scale)} + ထည့်မည့် {purityLabel(blend.p2, scale)} → {purityLabel(blend.pt, scale)}</p>
        <details className="mt-3 rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-xs font-semibold text-primary">ရောစပ်တွက်ချက်နည်းကြည့်ရန်</summary>
          <p className="mt-2 break-words font-mono text-[11px]">x = M × (Ptarget − Pcurrent) ÷ (Paddition − Ptarget)</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[11px] text-muted-foreground">
            <li>ပဲရည်/ကာရက်ကို သန့်ရွှေအချိုး (0 မှ 1) အဖြစ် ပြောင်းသည်။</li>
            <li>လက်ရှိသန့်ရွှေပမာဏ = {blend.m} × {blend.p1.toFixed(6)} = {blend.result.existingFineGoldGrams.toFixed(4)} g။</li>
            <li>လိုအပ်သော ထည့်ပစ္စည်း = {blend.result.additionMassGrams.toFixed(4)} g။</li>
            <li>နောက်ဆုံးအလေးချိန် = {blend.m} + {blend.result.additionMassGrams.toFixed(4)} = {blend.result.finalMassGrams.toFixed(4)} g။</li>
          </ol>
        </details>
      </>}
    </div>

    <div className="border-t border-border pt-4 space-y-3">
      <h3 className="text-sm font-bold text-primary">၂။ အရည်ကျို / လုပ်ငန်းစဉ် ဆုံးရှုံးမှုတွက်ချက်ခြင်း</h3>
      <p className="text-xs text-muted-foreground">ဆုံးရှုံးမှုရာခိုင်နှုန်းကို ကိုယ့်အလုပ်ရုံ၏ မှတ်တမ်းအရ ကိုယ်တိုင်ထည့်ပါ။ ပုံသေဆုံးရှုံးမှုနှုန်း မသတ်မှတ်ထားပါ။</p>
      <label className="block space-y-1 text-xs"><span className="text-muted-foreground">ကျပ်သားဂရမ်စံနှုန်း</span><select value={gramStandard} onChange={e => setGramStandard(e.target.value as GramStandard)} className="w-full rounded-lg bg-muted p-2.5"><option value="old">16.606 g / ကျပ်</option><option value="new">16.329 g / ကျပ်</option></select></label>
      <div className="grid grid-cols-2 gap-3">
        <GoldMassInput label="လုပ်ငန်းစဉ်မတိုင်မီ အလေးချိန်" valueGrams={Number(inputMass) || 0} onChange={v => setInputMass(String(v))} gramStandard={gramStandard} showStandardSelect={false}/>
        <Field label="ဆုံးရှုံးမှု (%)" value={lossPercent} onChange={setLossPercent} step="0.1" />
      </div>
      <div className="rounded-lg bg-muted/50 p-3">
        <p className="text-xs text-muted-foreground">ခန့်မှန်းဆုံးရှုံးမည့်အလေးချိန်</p>
        <p className="font-mono text-lg font-semibold">{loss ? formatMassWithMyanmar(loss.expectedLossGrams, gramStandard) : '—'}</p>
        <p className="mt-2 text-xs text-muted-foreground">လုပ်ငန်းစဉ်ပြီးနောက် ခန့်မှန်းကျန်ရှိမည့်အလေးချိန်</p>
        <p className="font-mono text-2xl font-bold text-primary">{loss ? formatMassWithMyanmar(loss.expectedFinishedMassGrams, gramStandard) : '—'}</p>
        {loss && <details className="mt-3 rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-xs font-semibold text-primary">ဆုံးရှုံးမှုတွက်ချက်နည်းကြည့်ရန်</summary>
          <p className="mt-2 font-mono text-[11px]">ကျန်အလေးချိန် = မူလအလေးချိန် × (1 − ဆုံးရှုံးမှု% ÷ 100)</p>
          <p className="mt-2 text-[11px] text-muted-foreground">{inputMass} × (1 − {lossPercent} ÷ 100) = {loss.expectedFinishedMassGrams.toFixed(4)} g။</p>
        </details>}
      </div>
      <GoldMassInput label="လိုချင်သော အချောထည်အလေးချိန်" valueGrams={Number(finishedTarget) || 0} onChange={v => setFinishedTarget(String(v))} gramStandard={gramStandard} showStandardSelect={false}/>
      <div className="rounded-lg bg-primary/10 p-3">
        <p className="text-xs text-muted-foreground">လိုအပ်မည့် မူလရွှေအလေးချိန်</p>
        <p className="font-mono text-2xl font-bold text-primary">{required ? formatMassWithMyanmar(required.requiredInputMassGrams, gramStandard) : '—'}</p>
        {required && <p className="mt-1 text-[11px] text-muted-foreground">မူလအလေးချိန် {required.requiredInputMassGrams.toFixed(4)} g − ခန့်မှန်းဆုံးရှုံးမှု {required.expectedLossGrams.toFixed(4)} g = {required.targetFinishedMassGrams.toFixed(4)} g။</p>}
      </div>
    </div>
  </div>;
}
