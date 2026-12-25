import { useState } from 'react';
import { Download, FileJson, ShieldCheck } from 'lucide-react';
import { parseAlloyTrials, ALLOY_TRIALS_STORAGE_KEY } from '@/lib/alloyTrialDatabase';
import { parseInventoryTransactions, WORKSHOP_INVENTORY_STORAGE_KEY } from '@/lib/workshopInventory';
import { parseJobOrders, WORKSHOP_JOB_ORDERS_STORAGE_KEY } from '@/lib/workshopJobOrders';\nimport { parseGoldRecoveryTrials, GOLD_RECOVERY_TRIALS_STORAGE_KEY } from '@/lib/goldRecoveryTrialDatabase';
import {
  createWorkshopBackup, downloadWorkshopBackup, parseWorkshopBackup,
  restoreWorkshopBackup, type WorkshopBackup,
} from '@/lib/workshopBackup';

function readStored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function WorkshopBackupPanel() {
  const [pending, setPending] = useState<WorkshopBackup | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const exportBackup = () => {
    try {
      const backup = createWorkshopBackup(
        parseAlloyTrials(readStored(ALLOY_TRIALS_STORAGE_KEY)),
        parseInventoryTransactions(readStored(WORKSHOP_INVENTORY_STORAGE_KEY)),
        new Date(),
        parseJobOrders(readStored(WORKSHOP_JOB_ORDERS_STORAGE_KEY)),
        parseGoldRecoveryTrials(readStored(GOLD_RECOVERY_TRIALS_STORAGE_KEY)),
      );
      downloadWorkshopBackup(backup);
      setMessage('Backup ဖိုင် ထုတ်ယူပြီးပါပြီ။ ဖုန်းအပြင်ဘက် လုံခြုံသောနေရာတွင် သိမ်းထားပါ။');
    } catch {
      setMessage('Backup ထုတ်ယူမရပါ။ Browser သိုလှောင်မှုကို စစ်ဆေးပါ။');
    }
  };
  const readBackup = async (file?: File) => {
    setPending(null);
    setMessage('');
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Backup ဖိုင်သည် 10 MB ထက်ကြီးနေသည်။');
      const backup = parseWorkshopBackup(await file.text());
      setPending(backup);
      setMessage('Backup ဖိုင်မှန်ကန်ကြောင်း စစ်ဆေးပြီးပါပြီ။ Restore မလုပ်မီ လက်ရှိဒေတာကို Backup ထုတ်ထားပါ။');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Backup ဖိုင်ကို ဖတ်မရပါ။');
    } finally { setBusy(false); }
  };
  const restore = () => {
    if (!pending) return;
    const confirmed = window.confirm(
      `လက်ရှိ အလုပ်ရုံမှတ်တမ်းများကို အစားထိုးမည်။\\nစမ်းသပ်မှတ်တမ်း: ${pending.alloyTrials.length} ခု\\nကုန်ကြမ်းစာရင်း: ${pending.inventoryTransactions.length} ခု\\nအလုပ်အမိန့်: ${pending.jobOrders.length} ခု\\nအခေါက်ချွတ်စမ်းသပ်မှု: ${pending.recoveryTrials.length} ခု\\nဆက်လုပ်မလား?`,
    );
    if (!confirmed) return;
    try {
      restoreWorkshopBackup(localStorage, pending);
      setPending(null);
      setMessage('Restore အောင်မြင်ပါပြီ။ ဒေတာအသစ်ပြန်ဖတ်ရန် စာမျက်နှာကို ပြန်ဖွင့်နေပါသည်။');
      window.location.reload();
    } catch {
      setMessage('Restore မအောင်မြင်ပါ။ လက်ရှိဒေတာကို ပြန်လည်ထိန်းသိမ်းရန် ကြိုးစားပြီးပါပြီ။ Storage နေရာလွတ်ကို စစ်ဆေးပါ။');
    }
  };
  return <section className="space-y-3 border-t border-border pt-4">
    <div>
      <h2 className="flex items-center gap-2 text-sm font-bold text-primary"><ShieldCheck size={16}/> ၈။ အလုပ်ရုံ Backup / Restore</h2>
      <p className="mt-1 text-xs text-muted-foreground">သတ္တုစပ်စမ်းသပ်မှတ်တမ်း၊ ကုန်ကြမ်းအဝင်/အထွက်နှင့် Job Order များကို JSON ဖိုင်တစ်ခုတည်းဖြင့် သိမ်းဆည်း၊ ပြန်လည်ရယူနိုင်သည်။</p>
    </div>
    <button type="button" onClick={exportBackup} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-3 text-sm font-semibold text-primary-foreground"><Download size={16}/> Backup JSON ထုတ်ယူမည်</button>
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-muted/50 p-3 text-sm font-medium">
      <FileJson size={16}/> {busy ? 'ဖိုင်စစ်ဆေးနေသည်...' : 'Backup JSON ဖိုင်ရွေးမည်'}
      <input type="file" accept=".json,application/json" disabled={busy} className="sr-only" onChange={event => { void readBackup(event.target.files?.[0]); event.currentTarget.value = ''; }}/>
    </label>
    {pending && <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <p className="text-xs font-semibold">Restore လုပ်မည့် Backup</p>
      <p className="text-xs text-muted-foreground">ထုတ်ယူခဲ့သည့်ရက် — {new Date(pending.exportedAt).toLocaleString('my-MM')}</p>
      <div className="grid grid-cols-2 gap-2 text-xs"><p>သတ္တုစပ်မှတ်တမ်း — <strong>{pending.alloyTrials.length} ခု</strong></p><p>ကုန်ကြမ်းစာရင်း — <strong>{pending.inventoryTransactions.length} ခု</strong></p><p>အလုပ်အမိန့် — <strong>{pending.jobOrders.length} ခု</strong></p><p>အခေါက်ချွတ်စမ်းသပ်မှု — <strong>{pending.recoveryTrials.length} ခု</strong></p></div>
      <p className="text-[10px] text-amber-600">Restore သည် လက်ရှိမှတ်တမ်းအားလုံးကို Backup ဖိုင်ထဲရှိဒေတာဖြင့် အစားထိုးမည်။ ပေါင်းစပ်ခြင်းမဟုတ်ပါ။</p>
      <button type="button" onClick={restore} className="w-full rounded-lg bg-primary p-2.5 text-xs font-semibold text-primary-foreground">အတည်ပြုပြီး Restore လုပ်မည်</button>
      <button type="button" onClick={()=>setPending(null)} className="w-full rounded-lg bg-muted p-2.5 text-xs">မလုပ်တော့ပါ</button>
    </div>}
    {message && <p role="status" className="rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground">{message}</p>}
    <p className="text-[10px] leading-relaxed text-amber-600">လုံခြုံရေး — Backup ဖိုင်တွင် အလုပ်ရုံ၏ စမ်းသပ်မှတ်တမ်းနှင့် ကုန်ကြမ်းစာရင်းများ ပါဝင်သည်။ မျှဝေမည့်အခါ သတိပြုပါ။ Restore မလုပ်မီ လက်ရှိဒေတာကို Backup ထုတ်ထားပါ။ ဤလုပ်ဆောင်ချက်သည် Cloud Sync မဟုတ်ပါ။</p>
  </section>;
}
