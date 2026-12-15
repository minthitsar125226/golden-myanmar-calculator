import { useMemo, useState } from 'react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar } from '@/lib/goldUtils';
import { Save, Trash2, Download, Search, GitCompareArrows } from 'lucide-react';
import { calculateGoldCopperSilverAlloy } from '@/lib/goldAlloyComposition';
import { fromTotalPoints, type GramStandard } from '@/lib/goldUtils';
import { compareAssay, createAlloyTrial, parseAlloyTrials, ALLOY_TRIALS_STORAGE_KEY, type AlloyTrial, type AlloyTrialStatus, type AlloyWorkCondition } from '@/lib/alloyTrialDatabase';
import { exportAlloyTrialsCsv, filterAlloyTrials, type AlloyTrialFilter } from '@/lib/alloyTrialTools';

const readTrials = () => {
  try { return parseAlloyTrials(localStorage.getItem(ALLOY_TRIALS_STORAGE_KEY)); } catch { return []; }
};
function TrialField({ label, value, onChange, step = '0.01', type = 'number' }: { label: string; value: string; onChange: (value: string) => void; step?: string; type?: 'number' | 'text' }) {
  return <label className="block min-w-0 space-y-1"><span className="text-xs text-muted-foreground">{label}</span><input type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? step : undefined} value={value} onChange={e => onChange(e.target.value)} className="w-full rounded-lg bg-muted p-2.5 text-sm font-mono" /></label>;
}
export function AlloyWorkshopPanel() {
  const [trials, setTrials] = useState<AlloyTrial[]>(readTrials);
  const [name, setName] = useState('');
  const [kyat, setKyat] = useState('1');
  const [weightPae, setWeightPae] = useState('0');
  const [goldPae, setGoldPae] = useState('16');
  const [copper, setCopper] = useState(0.5);
  const [silver, setSilver] = useState(0.5);
  const [standard, setStandard] = useState<GramStandard>('old');
  const [measured, setMeasured] = useState('');
  const [status, setStatus] = useState<AlloyTrialStatus>('draft');
  const [color, setColor] = useState('');
  const [condition, setCondition] = useState<AlloyWorkCondition>('annealed');
  const [workability, setWorkability] = useState('');
  const [processNotes, setProcessNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<AlloyTrialFilter>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const visibleTrials = useMemo(() => filterAlloyTrials(trials, searchQuery, filterStatus), [trials, searchQuery, filterStatus]);
  const comparedTrials = trials.filter(t => compareIds.includes(t.id)).slice(0, 2);
  const downloadCsv = () => {
    if (trials.length === 0) return;
    const blob = new Blob([exportAlloyTrialsCsv(trials)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'alloy-workshop-trials.csv'; anchor.click();
    URL.revokeObjectURL(url);
  };
  const toggleCompare = (id: string) => setCompareIds(current => current.includes(id) ? current.filter(x => x !== id) : current.length < 2 ? [...current, id] : [current[1], id]);
  const calculation = useMemo(() => {
    const k=Number(kyat), p=Number(weightPae), purity=Number(goldPae), cu=Number(copper), ag=Number(silver);
    if (![k,p,purity,cu,ag].every(Number.isFinite) || k<0 || p<0 || p>=16 || purity<=0 || purity>16 || cu<0 || ag<0 || (k===0&&p===0)) return null;
    try { return calculateGoldCopperSilverAlloy({goldWeight:fromTotalPoints((k*1280)+(p*80)),goldPurityPae:purity,copperGrams:cu,silverGrams:ag,gramStandard:standard}); } catch { return null; }
  },[kyat,weightPae,goldPae,copper,silver,standard]);
  const persist = (next: AlloyTrial[]) => {
    try { localStorage.setItem(ALLOY_TRIALS_STORAGE_KEY,JSON.stringify(next)); setTrials(next); }
    catch { window.alert('မှတ်တမ်းသိမ်းဆည်းမရပါ။ ဖုန်းသိုလှောင်မှုကို စစ်ဆေးပါ။'); }
  };
  const save = () => {
    if (!calculation) { window.alert('တွက်ချက်မှုအချက်အလက်များကို စစ်ဆေးပါ။'); return; }
    const assay = measured.trim() ? Number(measured) : null;
    try {
      const trial=createAlloyTrial({name,status,goldWeight:fromTotalPoints((Number(kyat)*1280)+(Number(weightPae)*80)),goldPurityPae:Number(goldPae),copperGrams:copper,silverGrams:silver,gramStandard:standard,theoreticalPurityPae:calculation.finalPurityPae,measuredPurityPae:assay,observedColor:color,workCondition:condition,workability,processNotes,generalNotes:notes});
      persist([trial,...trials]); setName(''); setMeasured(''); setColor(''); setWorkability(''); setProcessNotes(''); setNotes(''); setStatus('draft');
    } catch (error) { window.alert(error instanceof Error ? error.message : 'မှတ်တမ်းမသိမ်းနိုင်ပါ။'); }
  };
  return <section className="space-y-3 border-t border-border pt-4">
    <div><h3 className="text-sm font-bold text-primary">၆။ အလုပ်ရုံ သတ္တုစပ်စမ်းသပ်မှတ်တမ်း</h3><p className="mt-1 text-xs text-muted-foreground">တွက်ချက်ထားသော စပ်စပ်ပမာဏ၊ assay ရလဒ်နှင့် လက်တွေ့အလုပ်လုပ်ပုံကို မှတ်တမ်းတင်ပြီး နောက်တစ်ကြိမ် ပြန်အသုံးပြုနိုင်သည်။</p></div>
    <div className="grid grid-cols-2 gap-2">
      <TrialField label="စမ်းသပ်မှုအမည်" value={name} onChange={setName} type="text" />
      <label className="space-y-1 text-xs"><span className="text-muted-foreground">မှတ်တမ်းအဆင့်</span><select value={status} onChange={e=>setStatus(e.target.value as AlloyTrialStatus)} className="w-full rounded-lg bg-muted p-2.5"><option value="draft">မစမ်းသပ်ရသေး</option><option value="tested">စမ်းသပ်ပြီး</option><option value="verified">Assay အတည်ပြုပြီး</option></select></label>
      <TrialField label="ရွှေ (ကျပ်သား)" value={kyat} onChange={setKyat}/><TrialField label="အပိုပဲ (0–15.99)" value={weightPae} onChange={setWeightPae}/>
      <TrialField label="ရွှေပဲရည် (0–16)" value={goldPae} onChange={setGoldPae}/><GoldMassInput label="ကြေးနီအလေးချိန်" valueGrams={copper} onChange={setCopper} gramStandard={standard} showStandardSelect={false}/>
      <GoldMassInput label="ငွေအလေးချိန်" valueGrams={silver} onChange={setSilver} gramStandard={standard} showStandardSelect={false}/><TrialField label="Assay တိုင်းတာပဲရည် (မရှိလျှင်ချန်)" value={measured} onChange={setMeasured}/>
    </div>
    <label className="block space-y-1 text-xs"><span className="text-muted-foreground">ကျပ်သားဂရမ်စံနှုန်း</span><select value={standard} onChange={e=>setStandard(e.target.value as GramStandard)} className="w-full rounded-lg bg-muted p-2.5"><option value="old">16.606 g</option><option value="new">16.329 g</option></select></label>
    {calculation && <div className="rounded-lg bg-muted/50 p-3 text-xs space-y-1"><p>သီအိုရီပဲရည် — <strong className="font-mono text-primary">{calculation.finalPurityPae.toFixed(4)} ပဲ</strong></p><p>စုစုပေါင်း — {formatMassWithMyanmar(calculation.totalMassGrams, standard)}</p><p>ကြေးနီ {calculation.copperPercent.toFixed(2)}% · ငွေ {calculation.silverPercent.toFixed(2)}% · ရွှေ {calculation.goldPercent.toFixed(2)}%</p></div>}
    <div className="grid grid-cols-2 gap-2">
      <TrialField label="လက်တွေ့မြင်ရသောအရောင်" value={color} onChange={setColor} type="text"/>
      <label className="space-y-1 text-xs"><span className="text-muted-foreground">သတ္တုအခြေအနေ</span><select value={condition} onChange={e=>setCondition(e.target.value as AlloyWorkCondition)} className="w-full rounded-lg bg-muted p-2.5"><option value="as-cast">ပုံသွင်းပြီး</option><option value="annealed">အပူပေးပျော့ထား</option><option value="cold-worked">ထုရိုက်/ဆွဲဆန့်ပြီး</option></select></label>
      <TrialField label="အလုပ်လုပ်ရလွယ်ကူမှု / ပျော့မာမှု" value={workability} onChange={setWorkability} type="text"/>
      <TrialField label="အပူပေးမှု / အအေးခံမှု မှတ်ချက်" value={processNotes} onChange={setProcessNotes} type="text"/>
    </div>
    <label className="block space-y-1 text-xs"><span className="text-muted-foreground">အခြားမှတ်ချက်</span><textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2} className="w-full rounded-lg bg-muted p-2.5"/></label>
    <button type="button" onClick={save} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-3 text-sm font-semibold text-primary-foreground"><Save size={16}/> စမ်းသပ်မှတ်တမ်း သိမ်းမည်</button>
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-semibold">သိမ်းဆည်းထားသော စမ်းသပ်မှုများ ({visibleTrials.length}/{trials.length})</h4><button type="button" onClick={downloadCsv} disabled={trials.length===0} className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-2 text-xs disabled:opacity-40"><Download size={14}/> CSV ထုတ်မည်</button></div>
      <div className="grid grid-cols-[1fr_auto] gap-2"><label className="flex items-center gap-2 rounded-lg bg-muted px-2.5"><Search size={14}/><input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="အမည်၊ အရောင်၊ မှတ်ချက် ရှာရန်" className="min-w-0 flex-1 bg-transparent py-2 text-xs outline-none"/></label><select value={filterStatus} onChange={e=>setFilterStatus(e.target.value as AlloyTrialFilter)} className="rounded-lg bg-muted px-2 text-xs"><option value="all">အားလုံး</option><option value="draft">Draft</option><option value="tested">Tested</option><option value="verified">Verified</option></select></div>
      {comparedTrials.length===2 && <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2"><p className="flex items-center gap-2 text-xs font-semibold"><GitCompareArrows size={14}/> စပ်နည်းနှစ်မျိုး နှိုင်းယှဉ်ချက်</p><div className="grid grid-cols-2 gap-2 text-xs">{comparedTrials.map(t=><div key={t.id} className="space-y-1"><p className="font-semibold">{t.name}</p><p>သီအိုရီ {t.theoreticalPurityPae.toFixed(4)} ပဲ</p><p>Assay {t.measuredPurityPae===null?'မရှိ':t.measuredPurityPae.toFixed(4)+' ပဲ'}</p><p>ကြေးနီ {t.copperGrams}g · ငွေ {t.silverGrams}g</p></div>)}</div><button type="button" onClick={()=>setCompareIds([])} className="text-[11px] text-muted-foreground underline">နှိုင်းယှဉ်မှုရှင်းမည်</button></div>}
      {trials.length===0 && <p className="text-xs text-muted-foreground">မှတ်တမ်းမရှိသေးပါ။</p>}
      {trials.length>0 && visibleTrials.length===0 && <p className="text-xs text-muted-foreground">ရှာဖွေမှုနှင့်ကိုက်ညီသော မှတ်တမ်းမရှိပါ။</p>}
      {visibleTrials.map(t=><article key={t.id} className="space-y-2 rounded-lg border border-border p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2"><input aria-label={t.name+" နှိုင်းယှဉ်ရန်ရွေးချယ်"} type="checkbox" checked={compareIds.includes(t.id)} onChange={()=>toggleCompare(t.id)} className="mt-1 accent-primary"/><div><p className="text-sm font-semibold">{t.name}</p><p className="text-[10px] text-muted-foreground">{new Date(t.createdAt).toLocaleString('my-MM')} · {t.status==='verified'?'Assay အတည်ပြုပြီး':t.status==='tested'?'စမ်းသပ်ပြီး':'မစမ်းသပ်ရသေး'}</p></div></div>
          <button type="button" aria-label="မှတ်တမ်းဖျက်ရန်" onClick={()=>{if(window.confirm('ဤစမ်းသပ်မှတ်တမ်းကို ဖျက်မလား?')) { persist(trials.filter(x=>x.id!==t.id)); setCompareIds(ids=>ids.filter(x=>x!==t.id)); }}} className="rounded p-1 text-destructive"><Trash2 size={16}/></button>
        </div>
        <p className="font-mono text-xs">သီအိုရီ {t.theoreticalPurityPae.toFixed(4)} ပဲ · {t.copperGrams}g ကြေးနီ · {t.silverGrams}g ငွေ</p>
        <p className="text-xs">Assay — {t.measuredPurityPae===null?'မတိုင်းရသေး':t.measuredPurityPae.toFixed(4)+' ပဲ'}{compareAssay(t)!==null && <span className="ml-2 text-muted-foreground">ကွာခြားချက် {compareAssay(t)!.toFixed(4)} ပဲ</span>}</p>
        {(t.observedColor||t.workability||t.processNotes||t.generalNotes)&&<p className="text-[11px] text-muted-foreground">{[t.observedColor,t.workability,t.processNotes,t.generalNotes].filter(Boolean).join(' · ')}</p>}
        <button type="button" onClick={()=>{setName(t.name+' (ပြန်စမ်း)');setKyat(String(t.goldWeight.kyat));setWeightPae(String(t.goldWeight.pae));setGoldPae(String(t.goldPurityPae));setCopper(t.copperGrams);setSilver(t.silverGrams);setStandard(t.gramStandard);setMeasured('');setStatus('draft');setColor('');setWorkability('');setProcessNotes('');setNotes('');}} className="rounded-lg bg-muted px-3 py-2 text-xs font-medium">ဤစပ်နည်းကို ပြန်အသုံးပြုမည်</button>
      </article>)}
    </div>
    <p className="text-[10px] leading-relaxed text-amber-600">သတိပြုရန် — သီအိုရီပဲရည်သည် mass-balance တွက်ချက်မှုသာဖြစ်သည်။ Assay မတိုင်းရသေးသော စပ်နည်းကို အတည်ပြုစံနှုန်းအဖြစ် မသတ်မှတ်ပါ။ ဤမှတ်တမ်းများသည် လက်ရှိဖုန်း/Browser ၏ local storage ထဲတွင်သာ သိမ်းထားသည်။</p>
  </section>;
}
