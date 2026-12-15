import { useMemo, useState } from 'react';
import {
  calculateAlloyBlend, calculateProcessLoss, calculateRequiredInputMass,
  finenessToKarat, finenessToMyanmarPae, karatToFineness, myanmarPaeToFineness,
} from '@/lib/alloyCalculations';
import { calculateGoldCopperSilverAlloy } from '@/lib/goldAlloyComposition';
import { fromTotalPoints, formatWeight, type GramStandard } from '@/lib/goldUtils';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';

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

  const [baseKyat, setBaseKyat] = useState('1');
  const [baseWeightPae, setBaseWeightPae] = useState('0');
  const [basePae, setBasePae] = useState('16');
  const [copperGrams, setCopperGrams] = useState('0.5');
  const [silverGrams, setSilverGrams] = useState('0.5');
  const [gramStandard, setGramStandard] = useState<GramStandard>('old');
  const [workCondition, setWorkCondition] = useState<'annealed' | 'as-cast' | 'cold-worked'>('annealed');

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

  const composition = useMemo(() => {
    const kyat = nonNegative(baseKyat), weightPae = nonNegative(baseWeightPae), pae = nonNegative(basePae);
    const copper = nonNegative(copperGrams), silver = nonNegative(silverGrams);
    const purityValue = Number(basePae);
    if (kyat === null || weightPae === null || weightPae >= 16 || pae === null || copper === null || silver === null || !basePae.trim() || !Number.isFinite(purityValue) || purityValue <= 0 || purityValue > 16 || (kyat === 0 && weightPae === 0)) return null;
    try {
      const goldWeight = fromTotalPoints((kyat * 1280) + (weightPae * 80));
      return calculateGoldCopperSilverAlloy({ goldWeight, goldPurityPae: purityValue, copperGrams: copper, silverGrams: silver, gramStandard });
    } catch { return null; }
  }, [baseKyat, baseWeightPae, basePae, copperGrams, silverGrams, gramStandard]);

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
      <h3 className="text-sm font-bold text-primary">၃။ ရွှေသတ္တုရောစပ်မှုနှင့် ပဲရည်တွက်ချက်ခြင်း</h3>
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

    <div className="space-y-3 border-t border-border pt-4">
      <h3 className="text-sm font-bold text-primary">၄။ ကြေးနီနှင့် ငွေ ရွှေရည်စပ်စက်</h3>
      <p className="text-xs text-muted-foreground">ရွှေအလေးချိန်နှင့် ပဲရည်ကို သတ်မှတ်ပြီး ကြေးနီ၊ ငွေကို ဂရမ်ဖြင့်ထည့်ပါ။ ရောစပ်ပြီးနောက် စုစုပေါင်းအလေးချိန်နှင့် ရရှိမည့်ပဲရည်ကို တွက်ပေးပါမယ်။</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="ရွှေ (ကျပ်သား)" value={baseKyat} onChange={setBaseKyat} step="0.001" />
        <Field label="ရွှေအလေးချိန် အပိုပဲ (0–15.99)" value={baseWeightPae} onChange={setBaseWeightPae} step="0.01" />
        <Field label="ရွှေ၏ ပဲရည် (၁၆ ပဲအပြည့်)" value={basePae} onChange={setBasePae} step="0.01" />
        <GoldMassInput label="ထည့်မည့် ကြေးနီအလေးချိန်" valueGrams={Number(copperGrams) || 0} onChange={v => setCopperGrams(String(v))} gramStandard={gramStandard} showStandardSelect={false}/>
        <GoldMassInput label="ထည့်မည့် ငွေအလေးချိန်" valueGrams={Number(silverGrams) || 0} onChange={v => setSilverGrams(String(v))} gramStandard={gramStandard} showStandardSelect={false}/>
      </div>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">၁ ကျပ်သား၏ ဂရမ်စံနှုန်း</span>
        <select value={gramStandard} onChange={e => setGramStandard(e.target.value as GramStandard)} className="w-full rounded-lg bg-muted p-3 text-sm">
          <option value="old">၁၆.၆၀၆ g (Old)</option>
          <option value="new">၁၆.၃၂၉ g (New)</option>
        </select>
      </label>
      <p className="text-[10px] text-muted-foreground">မှတ်ချက် — ကျပ်သားဂရမ်စံနှုန်းနှစ်မျိုးရှိနေသဖြင့် ကိုယ့်အလုပ်ရုံသုံးစံနှုန်းကို ရွေးပါ။ မရွေးချယ်ဘဲ အလိုအလျောက် မခန့်မှန်းပါ။</p>
      <div className="rounded-lg bg-muted/50 p-3 space-y-2">
        <p className="text-xs text-muted-foreground">ရောစပ်ပြီးနောက် ရရှိမည့် ရွှေရည်</p>
        <p className="font-mono text-2xl font-bold text-primary">{composition ? `${composition.finalPurityPae.toFixed(4)} ပဲရည်` : 'တန်ဖိုးများကို စစ်ဆေးပါ'}</p>
        {composition && <>
          <p className="text-sm font-semibold">{composition.finalKarat.toFixed(3)} K</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><p className="text-muted-foreground">စုစုပေါင်းအလေးချိန်</p><p className="font-mono font-semibold">{formatMassWithMyanmar(composition.totalMassGrams, gramStandard)}</p></div>
            <div><p className="text-muted-foreground">ကျပ်သားအလေးချိန် ({gramStandard === 'old' ? '16.606 g/ကျပ်' : '16.329 g/ကျပ်'})</p><p className="font-mono font-semibold">{formatWeight(composition.totalWeight)}</p></div>
            <div><p className="text-muted-foreground">သန့်ရွှေပါဝင်မှု</p><p className="font-mono">{formatMassWithMyanmar(composition.fineGoldGrams, gramStandard)}</p></div>
            <div><p className="text-muted-foreground">ကြေးနီ / ငွေ အချိုး</p><p className="font-mono">{composition.copperToSilverRatio === null ? '—' : composition.copperToSilverRatio === Infinity ? 'ငွေမပါ' : composition.copperToSilverRatio.toFixed(3) + ' : 1'}</p></div>
          </div>
          <div className="space-y-1 pt-2">
            <p className="text-xs font-semibold">အလေးချိန်အလိုက် ပါဝင်မှု</p>
            <div className="flex h-3 overflow-hidden rounded-full bg-muted">
              <div className="bg-amber-400" style={{ width: `${composition.goldPercent}%` }} />
              <div className="bg-orange-600" style={{ width: `${composition.copperPercent}%` }} />
              <div className="bg-slate-400" style={{ width: `${composition.silverPercent}%` }} />
            </div>
            <div className="flex flex-wrap gap-x-3 text-[10px] text-muted-foreground">
              <span>ရွှေ {composition.goldPercent.toFixed(2)}%</span><span>ကြေးနီ {composition.copperPercent.toFixed(2)}%</span><span>ငွေ {composition.silverPercent.toFixed(2)}%</span>
            </div>
          </div>
          <div className="rounded-lg border border-border p-3 space-y-1">
            <p className="text-xs font-semibold">အရောင်သက်ရောက်မှု — {composition.colorTendency}</p>
            <p className="text-[10px] leading-relaxed text-muted-foreground">ကြေးနီနှင့် ငွေ၏ အလေးချိန်ကို နှိုင်းယှဉ်ပြထားသော သဘောထားသာဖြစ်သည်။ အရောင်အတိအကျမဟုတ်ပါ။ ရွှေရည်၊ အလွိုင်းအပြည့်အစုံ၊ အပူပေးမှု၊ မျက်နှာပြင်အချောသတ်မှုနှင့် အလင်းရောင်တို့က အရောင်ကို ပြောင်းလဲစေနိုင်သည်။</p>
          </div>
          <div className="space-y-2 rounded-lg border border-border p-3">
            <p className="text-xs font-semibold">အလုပ်လုပ်သည့်အခြေအနေနှင့် ပျော့မာမှု</p>
            <label className="block space-y-1">
              <span className="text-[11px] text-muted-foreground">လက်ရှိ သတ္တုအခြေအနေ</span>
              <select value={workCondition} onChange={e => setWorkCondition(e.target.value as typeof workCondition)} className="w-full rounded-lg bg-muted p-2 text-xs">
                <option value="as-cast">အရည်ကျိုပြီး / ပုံသွင်းပြီး (As-cast)</option>
                <option value="annealed">အပူပေးပျော့ထားပြီး (Annealed)</option>
                <option value="cold-worked">ထုရိုက် / ဆွဲဆန့်ပြီး (Cold-worked)</option>
              </select>
            </label>
            <p className="text-xs font-semibold">{workCondition === 'annealed' ? 'ပျော့ပြောင်းမှု ပြန်တိုးလာနိုင်သည်။' : workCondition === 'cold-worked' ? 'ထုရိုက်၊ ဆွဲဆန့်မှုကြောင့် မာကျောမှုတိုးပြီး ပုံသွင်းရခက်လာနိုင်သည်။' : 'ပုံသွင်းပြီးအခြေအနေ၏ မာကျောမှုသည် အအေးခံနှုန်းနှင့် သတ္တုဖွဲ့စည်းမှုအပေါ် မူတည်သည်။'}</p>
            <p className="text-[10px] leading-relaxed text-muted-foreground">အပူပေးပျော့ခြင်း (annealing) သည် ယခင်ထုရိုက်မှုကြောင့် ဖြစ်လာသော မာကျောမှုကို လျော့စေနိုင်သည်။ ထပ်ခါထပ်ခါ ထုရိုက်/ဆွဲဆန့်ခြင်းသည် work-hardening ဖြစ်စေနိုင်သည်။ သို့သော် အမှန်တကယ် မာကျောမှုနှင့် ပျော့ပြောင်းမှုကို သတ္တုဖွဲ့စည်းမှု၊ အပူချိန်၊ အအေးခံနည်းနှင့် စမ်းသပ်ချက်ဖြင့်သာ အတည်ပြုနိုင်သည်။</p>
          </div>
          <details className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer text-xs font-semibold text-primary">တွက်ချက်ပုံ အဆင့်လိုက်ကြည့်ရန်</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[11px] text-muted-foreground">
              <li>ရွှေထုထည် = ရွှေကျပ်သား × ရွေးထားသော ဂရမ်စံနှုန်း။</li>
              <li>သန့်ရွှေအလေးချိန် = ရွှေအလေးချိန် × ({basePae} ÷ 16) = {composition.fineGoldGrams.toFixed(4)} g။</li>
              <li>စုစုပေါင်း = ရွှေ {composition.goldMassGrams.toFixed(4)} + ကြေးနီ {composition.copperGrams.toFixed(4)} + ငွေ {composition.silverGrams.toFixed(4)} = {composition.totalMassGrams.toFixed(4)} g။</li>
              <li>ရည်ထွက်နှုန်း = သန့်ရွှေအလေးချိန် ÷ စုစုပေါင်းအလေးချိန် × 16 = {composition.finalPurityPae.toFixed(4)} ပဲရည်။</li>
            </ol>
          </details>
        </>}
      </div>
      <div className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-xs font-semibold">ကြေးနီ : ငွေ အချိုးနမူနာများ</p>
        <p className="text-[10px] text-muted-foreground">အောက်ပါအချိုးများသည် စမ်းသပ်ရန်အတွက်သာဖြစ်ပြီး ရိုးရာစံစပ်နည်း သို့မဟုတ် အာမခံထားသောအရောင် မဟုတ်ပါ။ ရွှေ၏ ပဲရည်နှင့် စုစုပေါင်းထည့်ပစ္စည်းပမာဏ မတူလျှင် ရလဒ်လည်း ကွာခြားမည်။</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <button type="button" onClick={() => { const total = (Number(copperGrams) || 0) + (Number(silverGrams) || 0); setCopperGrams((total * 0.25).toFixed(3)); setSilverGrams((total * 0.75).toFixed(3)); }} className="rounded-lg bg-muted p-2 text-xs">၁ : ၃<br/><span className="text-[10px] text-muted-foreground">ငွေ ပိုများ</span></button>
          <button type="button" onClick={() => { const total = (Number(copperGrams) || 0) + (Number(silverGrams) || 0); setCopperGrams((total * 0.5).toFixed(3)); setSilverGrams((total * 0.5).toFixed(3)); }} className="rounded-lg bg-muted p-2 text-xs">၁ : ၁<br/><span className="text-[10px] text-muted-foreground">တူညီ</span></button>
          <button type="button" onClick={() => { const total = (Number(copperGrams) || 0) + (Number(silverGrams) || 0); setCopperGrams((total * 0.75).toFixed(3)); setSilverGrams((total * 0.25).toFixed(3)); }} className="rounded-lg bg-muted p-2 text-xs">၃ : ၁<br/><span className="text-[10px] text-muted-foreground">ကြေးနီ ပိုများ</span></button>
        </div>
        <p className="text-[10px] text-muted-foreground">ခလုတ်နှိပ်လျှင် လက်ရှိ ကြေးနီ + ငွေ စုစုပေါင်းအလေးချိန်ကို မပြောင်းဘဲ အချိုးကိုသာ ပြောင်းပေးမည်။</p>
      </div>
      <p className="text-[10px] leading-relaxed text-muted-foreground">ထုတ်လုပ်မှုမပြုမီ နမူနာအနည်းငယ်စမ်းသပ်ပြီး ပဲရည်ကို assay ဖြင့်၊ အရောင်နှင့် ပျော့မာမှုကို အလုပ်ရုံစမ်းသပ်မှုဖြင့် အတည်ပြုပါ။</p>
    </div>

    <div className="border-t border-border pt-4 space-y-3">
      <h3 className="text-sm font-bold text-primary">၅။ အရည်ကျို / လုပ်ငန်းစဉ် ဆုံးရှုံးမှုတွက်ချက်ခြင်း</h3>
      <p className="text-xs text-muted-foreground">ဆုံးရှုံးမှုရာခိုင်နှုန်းကို ကိုယ့်အလုပ်ရုံ၏ မှတ်တမ်းအရ ကိုယ်တိုင်ထည့်ပါ။ ပုံသေဆုံးရှုံးမှုနှုန်း မသတ်မှတ်ထားပါ။</p>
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
