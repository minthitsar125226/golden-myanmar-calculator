import { useMemo, useState } from 'react';
import { ArrowDown, FlaskConical, Scale, Sparkles } from 'lucide-react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';
import type { GramStandard } from '@/lib/goldUtils';
import { calculateRequiredCopperSilver } from '@/lib/goldAlloyComposition';

const purityOptions = Array.from({ length: 32 }, (_, index) => 8 + index * 0.25);

export function GoldAlloyRecipePanel() {
  const [goldMass, setGoldMass] = useState(16.606);
  const [currentPurity, setCurrentPurity] = useState('16');
  const [targetPurity, setTargetPurity] = useState('14');
  const [copperShare, setCopperShare] = useState(50);
  const [standard, setStandard] = useState<GramStandard>('old');

  const result = useMemo(() => {
    const current = Number(currentPurity);
    const target = Number(targetPurity);
    if (!Number.isFinite(goldMass) || goldMass <= 0 || !currentPurity.trim() || !targetPurity.trim()) return null;
    try {
      return calculateRequiredCopperSilver({
        goldMassGrams: goldMass,
        currentPurityPae: current,
        targetPurityPae: target,
        copperSharePercent: copperShare,
      });
    } catch { return null; }
  }, [goldMass, currentPurity, targetPurity, copperShare]);

  const targetIsHigher = Number(targetPurity) > Number(currentPurity);
  return (
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-sm">
      <div className="bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/15 p-2.5 text-primary"><FlaskConical size={21}/></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><h3 className="text-sm font-bold">ရွှေရည်စပ်စက်</h3><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-semibold text-primary">AUTO</span></div>
            <p className="mt-0.5 text-[10px] text-muted-foreground">လိုချင်သော ပဲရည်အတွက် ကြေးနီနှင့် ငွေ ပမာဏတွက်ချက်ရန်</p>
          </div>
          <Sparkles size={18} className="text-primary/70"/>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold"><Scale size={14} className="text-primary"/> စတင်အသုံးပြုမည့် ရွှေ</div>
          <GoldMassInput label="ရွှေအလေးချိန်" valueGrams={goldMass} onChange={setGoldMass} gramStandard={standard} showStandardSelect={false}/>
          <label className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span>၁ ကျပ်သား ဂရမ်စံနှုန်း</span>
            <select value={standard} onChange={e => setStandard(e.target.value as GramStandard)} className="rounded-lg bg-muted px-3 py-1.5 text-xs text-foreground">
              <option value="old">16.606 g (စံဟောင်း)</option>
              <option value="new">16.329 g (စံသစ်)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="block text-[10px] text-muted-foreground">လက်ရှိရွှေပဲရည်</span>
            <div className="relative"><input aria-label="လက်ရှိရွှေပဲရည်" type="number" min="0.01" max="16" step="0.01" value={currentPurity} onChange={e => setCurrentPurity(e.target.value)} className="w-full rounded-xl border border-border bg-muted px-3 py-3 pr-12 font-mono text-lg font-semibold outline-none focus:border-primary"/><span className="absolute right-3 top-3.5 text-xs text-muted-foreground">ပဲ</span></div>
          </label>
          <label className="space-y-1.5">
            <span className="block text-[10px] text-muted-foreground">လိုချင်သော ပဲရည်</span>
            <select aria-label="လိုချင်သော ပဲရည်" value={targetPurity} onChange={e => setTargetPurity(e.target.value)} className="w-full rounded-xl border border-primary/30 bg-muted px-3 py-3 font-mono text-lg font-semibold text-primary outline-none focus:border-primary">
              {purityOptions.map(value => <option key={value} value={String(value)}>{Number.isInteger(value) ? value : value.toFixed(2)} ပဲ</option>)}
            </select>
          </label>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">ကြေးနီ / ငွေ အချိုး</span><span className="rounded-full bg-background px-2.5 py-1 font-mono text-xs font-semibold text-primary">{copperShare}% / {100 - copperShare}%</span></div>
          <input aria-label="ကြေးနီပါဝင်မှု ရာခိုင်နှုန်း" type="range" min="0" max="100" step="5" value={copperShare} onChange={e => setCopperShare(Number(e.target.value))} className="w-full accent-primary"/>
          <div className="flex justify-between text-[10px] text-muted-foreground"><span>ငွေ ပိုများ</span><span>ညီမျှ</span><span>ကြေးနီ ပိုများ</span></div>
          <div className="grid grid-cols-3 gap-1.5">
            {[25, 50, 75].map(value => <button key={value} type="button" aria-pressed={copperShare === value} onClick={() => setCopperShare(value)} className={`rounded-lg py-2 text-[10px] font-medium transition-colors ${copperShare === value ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground'}`}>{value}/{100-value}</button>)}
          </div>
        </div>

        {result ? (
          <div aria-live="polite" className="space-y-3">
            <div className="flex justify-center"><div className="flex items-center gap-1 text-[10px] text-muted-foreground"><ArrowDown size={13}/> လိုအပ်သော သတ္တုစပ်ပမာဏ</div></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3">
                <p className="text-[10px] font-medium text-muted-foreground">ကြေးနီ (Copper)</p>
                <p className="mt-1 font-mono text-xl font-bold text-orange-600">{result.copperGrams.toFixed(3)} <span className="text-xs">g</span></p>
                <p className="mt-1 text-[9px] text-muted-foreground">{formatMassWithMyanmar(result.copperGrams, standard)}</p>
              </div>
              <div className="rounded-xl border border-slate-400/30 bg-slate-400/5 p-3">
                <p className="text-[10px] font-medium text-muted-foreground">ငွေ (Silver)</p>
                <p className="mt-1 font-mono text-xl font-bold text-foreground">{result.silverGrams.toFixed(3)} <span className="text-xs">g</span></p>
                <p className="mt-1 text-[9px] text-muted-foreground">{formatMassWithMyanmar(result.silverGrams, standard)}</p>
              </div>
            </div>
            <div className="rounded-xl bg-primary/10 p-3">
              <div className="flex items-center justify-between gap-2 text-xs"><span className="text-muted-foreground">ထည့်ရမည့် သတ္တုစုစုပေါင်း</span><strong className="font-mono text-primary">{result.totalAdditionGrams.toFixed(3)} g</strong></div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="text-muted-foreground">စပ်ပြီး စုစုပေါင်းအလေးချိန်</span><strong className="font-mono">{result.finalMassGrams.toFixed(3)} g</strong></div>
              <p className="mt-1 text-[9px] text-muted-foreground">{formatMassWithMyanmar(result.finalMassGrams, standard)}</p>
            </div>
            <p className="text-center text-[10px] text-muted-foreground">လက်ရှိ {Number(currentPurity).toFixed(2)} ပဲ → ရည်မှန်း {Number(targetPurity).toFixed(2)} ပဲ</p>
          </div>
        ) : (
          <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-300">
            {targetIsHigher ? 'လိုချင်သော ပဲရည်သည် လက်ရှိပဲရည်ထက် မြင့်နေပါသည်။ ကြေးနီ/ငွေထည့်ခြင်းဖြင့် ပဲရည်မြှင့်၍မရပါ။' : 'အလေးချိန်နှင့် ပဲရည်တန်ဖိုးများကို မှန်ကန်စွာ ဖြည့်ပါ။'}
          </div>
        )}

        <p className="text-[9px] leading-relaxed text-muted-foreground">တွက်ချက်မှုသည် ကြေးနီနှင့် ငွေကို ရွှေမပါသော သတ္တုအဖြစ်ယူဆသည့် သီအိုရီ mass-balance ဖြစ်သည်။ အချိုးကို မိမိအလုပ်ရုံ၏ စပ်နည်းအလိုက် ပြင်နိုင်သည်။ အရောင်၊ မာကျောမှုနှင့် အရည်ပျော်/ပုံသွင်းမှုရလဒ်ကို အာမမခံပါ။ လက်တွေ့အသုံးမပြုမီ အနည်းငယ်စမ်းသပ်ပြီး assay ဖြင့် အတည်ပြုပါ။</p>
      </div>
    </section>
  );
}
