import { useMemo, useState } from 'react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';
import type { GramStandard } from '@/lib/goldUtils';
import { calculateGoldRecoveryEstimate } from '@/lib/goldRecoveryEstimate';
import { createGoldRecoveryTrial, getHistoricalRecoveryRate, parseGoldRecoveryTrials, GOLD_RECOVERY_TRIALS_STORAGE_KEY, type GoldRecoveryTrial } from '@/lib/goldRecoveryTrialDatabase';

const purityOptions = Array.from({ length: 61 }, (_, index) => 1 + index * 0.25);
function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function readTrials(): GoldRecoveryTrial[] {
  try { return parseGoldRecoveryTrials(localStorage.getItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY)); } catch { return []; }
}
export function GoldRecoveryEstimatePanel() {
  const [inputMass, setInputMass] = useState(10);
  const [inputPurity, setInputPurity] = useState('12');
  const [recoveryRate, setRecoveryRate] = useState('');
  const [recoveredPurity, setRecoveredPurity] = useState('16');
  const [actualRecoveredMass, setActualRecoveredMass] = useState('');
  const [actualRecoveredPurity, setActualRecoveredPurity] = useState('');
  const [trials, setTrials] = useState<GoldRecoveryTrial[]>(readTrials);
  const [standard, setStandard] = useState<GramStandard>('old');
  const historicalRate = useMemo(() => getHistoricalRecoveryRate(trials), [trials]);
  const manualRate = numberOrNull(recoveryRate);
  const hasManualRate = recoveryRate.trim().length > 0;
  const effectiveRate = hasManualRate ? manualRate : historicalRate;
  const estimate = useMemo(() => {
    const purity = numberOrNull(inputPurity);
    const outputPurity = numberOrNull(recoveredPurity);
    if (purity === null || effectiveRate === null || effectiveRate === undefined || outputPurity === null || inputMass <= 0 ||
        purity <= 0 || purity > 16 || effectiveRate < 0 || effectiveRate > 100 || outputPurity <= 0 || outputPurity > 16) return null;
    try {
      return calculateGoldRecoveryEstimate({
        inputMassGrams: inputMass, inputPurityPae: purity,
        recoveryRatePercent: effectiveRate, recoveredPurityPae: outputPurity,
      });
    } catch { return null; }
  }, [inputMass, inputPurity, effectiveRate, recoveredPurity]);

  const persistTrials = (next: GoldRecoveryTrial[]) => {
    try {
      localStorage.setItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY, JSON.stringify(next));
      setTrials(next);
    } catch { window.alert('မှတ်တမ်းသိမ်းဆည်းမရပါ။ ဖုန်းသိုလှောင်မှုကို စစ်ဆေးပါ။'); }
  };
  const saveMeasuredTrial = () => {
    const purity = numberOrNull(inputPurity);
    const outputPurity = numberOrNull(actualRecoveredPurity);
    const outputMass = numberOrNull(actualRecoveredMass);
    if (purity === null || outputPurity === null || outputMass === null || outputMass < 0) {
      window.alert('လက်တွေ့ပြန်ရရှိသော အလေးချိန်ကို မှန်ကန်စွာ ဖြည့်ပါ။');
      return;
    }
    try {
      const trial = createGoldRecoveryTrial({
        inputMassGrams: inputMass,
        inputPurityPae: purity,
        recoveredMassGrams: outputMass,
        recoveredPurityPae: outputPurity,
      });
      persistTrials([trial, ...trials]);
      setActualRecoveredMass('');
      setActualRecoveredPurity('');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'မှတ်တမ်းမသိမ်းနိုင်ပါ။');
    }
  };

  return <section className="overflow-hidden rounded-2xl border border-border bg-card">
    <div className="border-b border-border bg-primary/5 p-4">
      <h3 className="text-sm font-bold text-primary">အခေါက်ချွတ် ခန့်မှန်းတွက်ချက်မှု</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">အလုပ်ရုံ၏ ယခင်လက်တွေ့စမ်းသပ်မှတ်တမ်းမှ ပြန်ရနှုန်းကို အလိုအလျောက်တွက်ပြီး ခန့်မှန်းနိုင်သည်။</p>
    </div>
    <div className="space-y-4 p-4">
      <GoldMassInput label="အခေါက်မချွတ်မီ ကုန်ကြမ်းအလေးချိန်" valueGrams={inputMass} onChange={setInputMass} gramStandard={standard} showStandardSelect={false}/>
      <label className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span>၁ ကျပ်သား ဂရမ်စံနှုန်း</span>
        <select value={standard} onChange={e => setStandard(e.target.value as GramStandard)} className="rounded-lg bg-muted px-3 py-1.5 text-xs text-foreground">
          <option value="old">16.606 g (စံဟောင်း)</option><option value="new">16.329 g (စံသစ်)</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0 space-y-1.5">
          <span className="text-[10px] text-muted-foreground">လက်ရှိရွှေရည် (ပဲ)</span>
          <select value={inputPurity} onChange={e => setInputPurity(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm">
            {purityOptions.map(value => <option key={value} value={String(value)}>{Number.isInteger(value) ? value : value.toFixed(2)} ပဲရည်</option>)}
          </select>
        </label>
        <label className="block min-w-0 space-y-1.5">
          <span className="text-[10px] text-muted-foreground">ပြန်ရမည့်အခေါက် ပဲရည်</span>
          <select value={recoveredPurity} onChange={e => setRecoveredPurity(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm">
            {purityOptions.map(value => <option key={value} value={String(value)}>{Number.isInteger(value) ? value : value.toFixed(2)} ပဲရည်</option>)}
          </select>
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="text-[10px] text-muted-foreground">ရွှေပြန်ရနိုင်မှု (%) — ကိုယ်တိုင်သတ်မှတ်လိုလျှင်သာ ထည့်ပါ</span>
        <input type="number" min="0" max="100" step="0.1" inputMode="decimal" placeholder={historicalRate === null ? 'အလုပ်ရုံမှတ်တမ်းမရှိသေးပါ' : `မှတ်တမ်းပျမ်းမျှ ${historicalRate.toFixed(2)}% ကို အသုံးပြုမည်`} value={recoveryRate} onChange={e => setRecoveryRate(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm"/>
        <span className="block text-[10px] leading-relaxed text-muted-foreground">မထည့်ပါက အောက်တွင်သိမ်းထားသော လက်တွေ့စမ်းသပ်မှတ်တမ်းများ၏ သန့်ရွှေအလေးချိန်အလိုက် ပျမ်းမျှနှုန်းကို သုံးမည်။ ကိုယ်တိုင်ထည့်ပါက ထိုနှုန်းက မှတ်တမ်းပျမ်းမျှကို အစားထိုးမည်။</span>
      </label>

      {estimate ? <div aria-live="polite" className="space-y-3 rounded-xl bg-muted/50 p-3">
        <div>
          <p className="text-[10px] text-muted-foreground">ကုန်ကြမ်းထဲရှိ သန့်ရွှေ ခန့်မှန်းပမာဏ</p>
          <p className="font-mono text-lg font-semibold">{formatMassWithMyanmar(estimate.inputFineGoldGrams, standard)}</p>
        </div>
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="text-[10px] font-semibold text-primary">ပြန်ရရှိနိုင်မည့် အခေါက်ရွှေ ခန့်မှန်းအလေးချိန်</p>
          <p className="mt-1 font-mono text-2xl font-bold text-primary">{formatMassWithMyanmar(estimate.recoveredGoldMassGrams, standard)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">သတ်မှတ်ပြန်ရပဲရည် {estimate.recoveredPurityPae.toFixed(2)} ပဲ · ပြန်ရနိုင်မှု {estimate.recoveryRatePercent.toFixed(2)}%</p>
          <p className="mt-1 text-[10px] font-medium text-primary">{hasManualRate ? 'မိမိကိုယ်တိုင်ထည့်ထားသော ရာခိုင်နှုန်းအရ ခန့်မှန်းချက်' : `အလုပ်ရုံစမ်းသပ်မှတ်တမ်း ${trials.length} ကြိမ်၏ ပျမ်းမျှအရ ခန့်မှန်းချက်`}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-border p-3">
            <p className="text-[10px] text-muted-foreground">ဆုံးရှုံးနိုင်သည့် သန့်ရွှေ</p>
            <p className="mt-1 font-mono text-base font-bold">{formatMassWithMyanmar(estimate.estimatedFineGoldLossGrams, standard)}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-[10px] text-muted-foreground">ပြန်မရရှိသည့် စုစုပေါင်းအလေးချိန်*</p>
            <p className="mt-1 font-mono text-base font-bold">{formatMassWithMyanmar(estimate.nonRecoveredTotalMassGrams, standard)}</p>
          </div>
        </div>
        <p className="text-[9px] leading-relaxed text-muted-foreground">* ပြန်မရရှိသည့် စုစုပေါင်းအလေးချိန်တွင် ကြေးနီ/ငွေကဲ့သို့ ရွှေမဟုတ်သော သတ္တုများနှင့် အကြွင်းအကျန်များလည်း ပါဝင်နိုင်သည်။ ၎င်းကို ရွှေဆုံးရှုံးမှုဟု မယူဆရပါ။</p>
      </div> : <div role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] text-amber-700 dark:text-amber-300">{hasManualRate ? 'ထည့်ထားသော ရာခိုင်နှုန်း သို့မဟုတ် ပဲရည်တန်ဖိုးကို စစ်ဆေးပါ။' : 'အလုပ်ရုံစမ်းသပ်မှတ်တမ်း မရှိသေးသောကြောင့် အလိုအလျောက်ပြန်ရနှုန်း မခန့်မှန်းနိုင်သေးပါ။ ပထမဆုံး လက်တွေ့စမ်းသပ်ရလဒ်ကို အောက်တွင်သိမ်းပါ၊ သို့မဟုတ် သိရှိထားသော ရာခိုင်နှုန်းကို ကိုယ်တိုင်ထည့်ပါ။'}</div>}

      <div className="space-y-2 rounded-xl border border-border p-3">
        <div>
          <h4 className="text-xs font-bold">လက်တွေ့အခေါက်ချွတ် စမ်းသပ်မှတ်တမ်းသိမ်းရန်</h4>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">အခေါက်ချွတ်ပြီးနောက် အမှန်တကယ်ချိန်ရသော အလေးချိန်ကို ထည့်သိမ်းပါ။ ရွှေရည်နှင့် အလေးချိန်အပေါ်မူတည်ပြီး ပြန်ရနှုန်းကို စနစ်ကတွက်ပေးမည်။</p>
        </div>
        <label className="block space-y-1">
          <span className="text-[10px] text-muted-foreground">လက်တွေ့ပြန်ရရှိသော အခေါက်ရွှေအလေးချိန်</span>
          <input type="number" min="0" step="0.001" inputMode="decimal" placeholder="ဂရမ်ဖြင့် ထည့်ပါ" value={actualRecoveredMass} onChange={e => setActualRecoveredMass(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm"/>
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] text-muted-foreground">လက်တွေ့တိုင်းတာထားသော ပြန်ရရွှေရည် (ပဲ)</span>
          <select value={actualRecoveredPurity} onChange={e => setActualRecoveredPurity(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm">
            <option value="">Assay မတိုင်းရသေးပါ</option>
            {purityOptions.map(value => <option key={value} value={String(value)}>{Number.isInteger(value) ? value : value.toFixed(2)} ပဲရည်</option>)}
          </select>
        </label>
        <button type="button" onClick={saveMeasuredTrial} className="w-full rounded-lg bg-primary px-3 py-2.5 text-xs font-semibold text-primary-foreground">လက်တွေ့စမ်းသပ်မှတ်တမ်း သိမ်းပြီး ပြန်ရနှုန်းတွက်မည်</button>
        {trials.length > 0 && <div className="space-y-2">
          <p className="text-[10px] font-semibold">သိမ်းထားသော မှတ်တမ်း {trials.length} ကြိမ် · သန့်ရွှေအလေးချိန်အလိုက် ပျမ်းမျှ {historicalRate?.toFixed(2)}%</p>
          {trials.slice(0, 5).map(trial => <div key={trial.id} className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span>{new Date(trial.createdAt).toLocaleDateString('my-MM')} · ကုန်ကြမ်း {trial.inputMassGrams.toFixed(3)}g → ပြန်ရ {trial.recoveredMassGrams.toFixed(3)}g</span>
            <span className="font-mono font-semibold">{trial.recoveryRatePercent.toFixed(2)}%</span>
            <button type="button" aria-label="စမ်းသပ်မှတ်တမ်းဖျက်ရန်" onClick={() => { if (window.confirm('ဤစမ်းသပ်မှတ်တမ်းကို ဖျက်မလား?')) persistTrials(trials.filter(t => t.id !== trial.id)); }} className="text-destructive">ဖျက်</button>
          </div>)}
        </div>}
      </div>
      <p className="text-[9px] leading-relaxed text-muted-foreground">ရလဒ်သည် သန့်ရွှေအလေးချိန် mass-balance အပေါ်အခြေခံသော ခန့်မှန်းချက်သာဖြစ်သည်။ မှတ်တမ်းများကို လက်ရှိဖုန်း/Browser local storage တွင်သာ သိမ်းသည်။ အမှန်တကယ်ရရှိမှုကို ချိန်တွယ်ခြင်းနှင့် assay ဖြင့် အတည်ပြုပါ။</p>
    </div>
  </section>;
}
