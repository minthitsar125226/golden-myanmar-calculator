import { useMemo, useState } from 'react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';
import type { GramStandard } from '@/lib/goldUtils';
import { calculateGoldRecoveryEstimate } from '@/lib/goldRecoveryEstimate';

const purityOptions = Array.from({ length: 61 }, (_, index) => 1 + index * 0.25);
function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
export function GoldRecoveryEstimatePanel() {
  const [inputMass, setInputMass] = useState(10);
  const [inputPurity, setInputPurity] = useState('12');
  const [recoveryRate, setRecoveryRate] = useState('');
  const [recoveredPurity, setRecoveredPurity] = useState('16');
  const [standard, setStandard] = useState<GramStandard>('old');
  const estimate = useMemo(() => {
    const purity = numberOrNull(inputPurity);
    const rate = numberOrNull(recoveryRate);
    const outputPurity = numberOrNull(recoveredPurity);
    if (purity === null || rate === null || outputPurity === null || inputMass <= 0 ||
        purity <= 0 || purity > 16 || rate < 0 || rate > 100 || outputPurity <= 0 || outputPurity > 16) return null;
    try {
      return calculateGoldRecoveryEstimate({
        inputMassGrams: inputMass, inputPurityPae: purity,
        recoveryRatePercent: rate, recoveredPurityPae: outputPurity,
      });
    } catch { return null; }
  }, [inputMass, inputPurity, recoveryRate, recoveredPurity]);

  return <section className="overflow-hidden rounded-2xl border border-border bg-card">
    <div className="border-b border-border bg-primary/5 p-4">
      <h3 className="text-sm font-bold text-primary">အခေါက်ချွတ် ခန့်မှန်းတွက်ချက်မှု</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">ရွှေထည်ဟောင်း/ရွှေရည်နိမ့် ကုန်ကြမ်းမှ ပြန်ရနိုင်မည့် အခေါက်ရွှေနှင့် ရွှေဆုံးရှုံးမှုကို ခန့်မှန်းပါ။</p>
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
        <span className="text-[10px] text-muted-foreground">ခန့်မှန်း ရွှေပြန်လည်ရယူနိုင်မှု (%)</span>
        <input type="number" min="0" max="100" step="0.1" inputMode="decimal" placeholder="ဥပမာ 95 (မိမိအလုပ်ရုံမှတ်တမ်းအရ)" value={recoveryRate} onChange={e => setRecoveryRate(e.target.value)} className="w-full rounded-lg bg-muted p-3 font-mono text-sm"/>
        <span className="block text-[10px] leading-relaxed text-muted-foreground">ပုံသေစံနှုန်းမဟုတ်ပါ။ ယခင်အခေါက်ချွတ်လုပ်ငန်းမှတ်တမ်း/စမ်းသပ်ရလဒ်အရ ကိုယ်တိုင်ထည့်ပါ။</span>
      </label>

      {estimate ? <div aria-live="polite" className="space-y-3 rounded-xl bg-muted/50 p-3">
        <div>
          <p className="text-[10px] text-muted-foreground">ကုန်ကြမ်းထဲရှိ သန့်ရွှေ ခန့်မှန်းပမာဏ</p>
          <p className="font-mono text-lg font-semibold">{formatMassWithMyanmar(estimate.inputFineGoldGrams, standard)}</p>
        </div>
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="text-[10px] font-semibold text-primary">ပြန်ရရှိနိုင်မည့် အခေါက်ရွှေ ခန့်မှန်းအလေးချိန်</p>
          <p className="mt-1 font-mono text-2xl font-bold text-primary">{formatMassWithMyanmar(estimate.recoveredGoldMassGrams, standard)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">သတ်မှတ်ပြန်ရပဲရည် {estimate.recoveredPurityPae.toFixed(2)} ပဲ · ပြန်ရနိုင်မှု {estimate.recoveryRatePercent.toFixed(1)}%</p>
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
      </div> : <div role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] text-amber-700 dark:text-amber-300">အလေးချိန်၊ ရွှေရည်နှင့် ပြန်ရနိုင်မှု ရာခိုင်နှုန်းကို မှန်ကန်စွာ ဖြည့်ပါ။ ပြန်ရနိုင်မှု မသိသေးပါက အလုပ်ရုံမှတ်တမ်းမှ စမ်းသပ်နှုန်းကို ရယူပါ။</div>}
      <p className="text-[9px] leading-relaxed text-muted-foreground">ဤရလဒ်သည် ထည့်သွင်းထားသော ပြန်ရနိုင်မှုရာခိုင်နှုန်းနှင့် ပြန်ရမည့်ပဲရည်အပေါ် မူတည်သည့် သီအိုရီခန့်မှန်းချက်သာဖြစ်သည်။ အမှန်တကယ်ရရှိမှုကို အလေးချိန်ပြန်ချိန်ခြင်းနှင့် assay ဖြင့် အတည်ပြုပါ။</p>
    </div>
  </section>;
}
