import { Hammer } from 'lucide-react';
import { AlloyWorkshopPanel } from '@/components/AlloyWorkshopPanel';
import { WorkshopInventoryPanel } from '@/components/WorkshopInventoryPanel';
import { WorkshopBackupPanel } from '@/components/WorkshopBackupPanel';
import { WorkshopJobOrderPanel } from '@/components/WorkshopJobOrderPanel';
export function AlloyWorkshopScreen() {
  return <main className="min-h-screen px-4 pb-28 pt-5 space-y-4">
    <header className="flex items-center gap-3"><div className="rounded-xl bg-primary/10 p-3 text-primary"><Hammer size={22}/></div><div><h1 className="text-lg font-bold">အလုပ်ရုံ စမ်းသပ်ခန်း</h1><p className="text-xs text-muted-foreground">ရွှေ၊ ကြေးနီ၊ ငွေ သတ္တုစပ်မှတ်တမ်း</p></div></header>
    <AlloyWorkshopPanel/>
    <WorkshopInventoryPanel/>
    <WorkshopJobOrderPanel/>
    <WorkshopBackupPanel/>
  </main>;
}
