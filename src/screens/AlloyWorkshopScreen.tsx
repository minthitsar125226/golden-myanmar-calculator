import { useState } from 'react';
import { Hammer, FlaskConical, PackagePlus, ClipboardList, Database, Droplets, Coins } from 'lucide-react';
import { AlloyWorkshopPanel } from '@/components/AlloyWorkshopPanel';
import { WorkshopInventoryPanel } from '@/components/WorkshopInventoryPanel';
import { WorkshopBackupPanel } from '@/components/WorkshopBackupPanel';
import { WorkshopJobOrderPanel } from '@/components/WorkshopJobOrderPanel';
import { AlloyProcessPanel } from '@/components/AlloyProcessPanel';
import { GoldAlloyRecipePanel } from '@/components/GoldAlloyRecipePanel';
import { GoldRecoveryEstimatePanel } from '@/components/GoldRecoveryEstimatePanel';

type WorkshopSection = 'purity' | 'recovery' | 'alloy' | 'inventory' | 'jobs' | 'backup';
const menu: Array<{ id: WorkshopSection; label: string; icon: typeof FlaskConical; description: string }> = [
  { id: 'purity', label: 'ရွှေရည်', icon: Droplets, description: 'ပဲရည်/ကာရက်ပြောင်းလဲခြင်း၊ ရည်ချိန်ညှိခြင်းနှင့် အလျော့တွက်' },
  { id: 'recovery', label: 'အခေါက်ချွတ်', icon: Coins, description: 'ရွှေထည်ဟောင်းမှ အခေါက်ရွှေပြန်ရရှိမှု ခန့်မှန်းတွက်ချက်ခြင်း' },
  { id: 'alloy', label: 'သတ္တုစပ်မှတ်တမ်း', icon: FlaskConical, description: 'ကြေးနီ/ငွေ စပ်နည်းစမ်းသပ်ခြင်း၊ assay နှင့် မှတ်တမ်းများ' },
  { id: 'inventory', label: 'ကုန်ကြမ်း', icon: PackagePlus, description: 'ကုန်ကြမ်းလက်ကျန်နှင့် အဝင်/အထွက်စာရင်း' },
  { id: 'jobs', label: 'အလုပ်အမိန့်', icon: ClipboardList, description: 'ထုတ်လုပ်မှုအဆင့်နှင့် ပစ္စည်းသုံးစွဲမှု' },
  { id: 'backup', label: 'Backup', icon: Database, description: 'အလုပ်ရုံဒေတာ သိမ်းဆည်း/ပြန်ယူခြင်း' },
];
export function AlloyWorkshopScreen() {
  const [section, setSection] = useState<WorkshopSection>('purity');
  const active = menu.find(item => item.id === section)!;
  return <main className="min-h-screen px-4 pb-28 pt-5 space-y-4">
    <header className="flex items-center gap-3"><div className="rounded-xl bg-primary/10 p-3 text-primary"><Hammer size={22}/></div><div><h1 className="text-lg font-bold">အလုပ်ရုံ စီမံခန့်ခွဲမှု</h1><p className="text-xs text-muted-foreground">ရွှေရည်၊ သတ္တုစပ်၊ ကုန်ကြမ်း၊ ထုတ်လုပ်မှုနှင့် ဒေတာသိမ်းဆည်းမှု</p></div></header>
    <nav aria-label="အလုပ်ရုံလုပ်ဆောင်ချက်များ" className="grid grid-cols-2 gap-2">
      {menu.map(item => {
        const Icon = item.icon, selected = section === item.id;
        return <button key={item.id} type="button" aria-pressed={selected} onClick={() => setSection(item.id)}
          className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 text-left transition-colors ${selected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground'}`}>
          <Icon size={18} className="shrink-0"/>
          <span className="min-w-0"><span className="block text-xs font-semibold">{item.label}</span><span className="mt-0.5 block text-[9px] leading-relaxed opacity-75">{item.description}</span></span>
        </button>;
      })}
    </nav>
    <section aria-live="polite" className="space-y-3">
      <div><h2 className="text-sm font-bold">{active.label}</h2><p className="text-[10px] text-muted-foreground">{active.description}</p></div>
      {section === 'purity' && <><GoldAlloyRecipePanel/><AlloyProcessPanel/></>}
      {section === 'recovery' && <GoldRecoveryEstimatePanel/>}
      {section === 'alloy' && <AlloyWorkshopPanel/>}
      {section === 'inventory' && <WorkshopInventoryPanel/>}
      {section === 'jobs' && <WorkshopJobOrderPanel/>}
      {section === 'backup' && <WorkshopBackupPanel/>}
    </section>
  </main>;
}
