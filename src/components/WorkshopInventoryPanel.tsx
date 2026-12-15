import { useEffect, useMemo, useState } from 'react';
import { Download, PackagePlus, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar, type GramStandard } from '@/lib/goldUtils';
import {
  appendInventoryTransaction, exportInventoryCsv, inventoryBalance,
  parseInventoryTransactions, WORKSHOP_INVENTORY_STORAGE_KEY,
  type InventoryMaterial, type InventoryMovement, type InventoryTransaction,
} from '@/lib/workshopInventory';

const labels: Record<InventoryMaterial, string> = { gold: 'ရွှေ', copper: 'ကြေးနီ', silver: 'ငွေ' };
const movementLabels: Record<InventoryMovement, string> = {
  purchase: 'ဝယ်ယူအဝင်',
  consumption: 'ထုတ်လုပ်သုံးစွဲ',
  'scrap-return': 'အကျန်ပြန်ဝင်',
  'adjustment-in': 'လက်ကျန်တိုးညှိ',
  'adjustment-out': 'လက်ကျန်လျှော့ညှိ',
};
function readInventory(): InventoryTransaction[] {
  try { return parseInventoryTransactions(localStorage.getItem(WORKSHOP_INVENTORY_STORAGE_KEY)); }
  catch { return []; }
}
export function WorkshopInventoryPanel() {
  const [transactions, setTransactions] = useState<InventoryTransaction[]>(readInventory);
  useEffect(() => {
    const refresh = () => setTransactions(readInventory());
    window.addEventListener('workshop-inventory-updated', refresh);
    return () => window.removeEventListener('workshop-inventory-updated', refresh);
  }, []);
  const [material, setMaterial] = useState<InventoryMaterial>('gold');
  const [movement, setMovement] = useState<InventoryMovement>('purchase');
  const [quantity, setQuantity] = useState(1);
  const [gramStandard, setGramStandard] = useState<GramStandard>('old');
  const [note, setNote] = useState('');
  const balances = useMemo(() => ({
    gold: inventoryBalance(transactions, 'gold'),
    copper: inventoryBalance(transactions, 'copper'),
    silver: inventoryBalance(transactions, 'silver'),
  }), [transactions]);
  const persist = (next: InventoryTransaction[]) => {
    try {
      localStorage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, JSON.stringify(next));
      setTransactions(next);
      window.dispatchEvent(new Event('workshop-inventory-updated'));
    } catch { window.alert('ကုန်ကြမ်းစာရင်း သိမ်းဆည်းမရပါ။ ဖုန်းသိုလှောင်မှုကို စစ်ဆေးပါ။'); }
  };
  const save = () => {
    const amount = quantity;
    try {
      const next = appendInventoryTransaction(transactions, {
        material, movement, quantityGrams: amount, note: note.trim(),
      });
      persist(next);
      setQuantity(1);
      setNote('');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'စာရင်းသိမ်းဆည်းမရပါ။');
    }
  };
  const downloadCsv = () => {
    if (!transactions.length) return;
    const blob = new Blob([exportInventoryCsv(transactions)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'workshop-inventory.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return <section className="space-y-3 border-t border-border pt-4">
    <div>
      <h2 className="flex items-center gap-2 text-sm font-bold text-primary"><PackagePlus size={16}/> ၇။ ကုန်ကြမ်းလက်ကျန်စာရင်း</h2>
      <p className="mt-1 text-xs text-muted-foreground">ရွှေ၊ ကြေးနီ၊ ငွေ အဝင်/အထွက်ကို ဂရမ် သို့မဟုတ် မြန်မာ့ရိုးရာအလေးချိန်ယူနစ်ဖြင့် မှတ်တမ်းတင်ပါ။</p>
    </div>
    <div className="grid grid-cols-3 gap-2">
      {(['gold', 'copper', 'silver'] as const).map(key => <div key={key} className="rounded-lg bg-muted/70 p-2.5">
        <p className="text-xs text-muted-foreground">{labels[key]}</p>
        <p className="mt-1 font-mono text-sm font-bold">{formatMassWithMyanmar(balances[key], gramStandard)}</p>
      </div>)}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <label className="space-y-1 text-xs"><span className="text-muted-foreground">ကုန်ကြမ်း</span>
        <select value={material} onChange={e => setMaterial(e.target.value as InventoryMaterial)} className="w-full rounded-lg bg-muted p-2.5">
          <option value="gold">ရွှေ</option><option value="copper">ကြေးနီ</option><option value="silver">ငွေ</option>
        </select>
      </label>
      <label className="space-y-1 text-xs"><span className="text-muted-foreground">စာရင်းအမျိုးအစား</span>
        <select value={movement} onChange={e => setMovement(e.target.value as InventoryMovement)} className="w-full rounded-lg bg-muted p-2.5">
          {Object.entries(movementLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <div className="col-span-2 space-y-2"><label className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground"><span>၁ ကျပ်သား ဂရမ်စံနှုန်း</span><select value={gramStandard} onChange={e=>setGramStandard(e.target.value as GramStandard)} className="rounded-md bg-muted px-2 py-1"><option value="old">16.606 g</option><option value="new">16.329 g</option></select></label><GoldMassInput label="ကုန်ကြမ်းပမာဏ" valueGrams={quantity} onChange={setQuantity} gramStandard={gramStandard} showStandardSelect={false}/></div>
      <label className="space-y-1 text-xs"><span className="text-muted-foreground">မှတ်ချက် (ရွေးချယ်နိုင်)</span>
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="ဘောင်ချာ၊ အလုပ်အမည်..." className="w-full rounded-lg bg-muted p-2.5"/>
      </label>
    </div>
    <p className="text-[10px] text-muted-foreground">အထွက်စာရင်းသည် လက်ကျန်ထက် မကျော်နိုင်ပါ။ အကျန်ပြန်ဝင်မှုကို သုံးစွဲမှုမှ အလိုအလျောက် မခန့်မှန်းဘဲ ကိုယ်တိုင်တိုင်းတာပြီး ထည့်ပါ။</p>
    <button type="button" onClick={save} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-3 text-sm font-semibold text-primary-foreground"><PackagePlus size={16}/> စာရင်းသိမ်းမည်</button>
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-xs font-semibold">အဝင်/အထွက်မှတ်တမ်း ({transactions.length})</h3>
      <button type="button" onClick={downloadCsv} disabled={!transactions.length} className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-2 text-xs disabled:opacity-40"><Download size={14}/> CSV ထုတ်မည်</button>
    </div>
    {transactions.length === 0 && <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">စာရင်းမရှိသေးပါ။ စတင်လက်ကျန်ရှိပါက “လက်ကျန်တိုးညှိ” ဖြင့် ထည့်နိုင်သည်။</p>}
    <div className="max-h-80 space-y-2 overflow-y-auto">
      {transactions.map(item => {
        const inbound = item.movement === 'purchase' || item.movement === 'scrap-return' || item.movement === 'adjustment-in';
        return <article key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className={inbound ? 'mt-0.5 text-emerald-600' : 'mt-0.5 text-amber-600'}>{inbound ? <ArrowDownToLine size={15}/> : <ArrowUpFromLine size={15}/>}</span>
            <div className="min-w-0">
              <p className="text-xs font-semibold">{labels[item.material]} · {movementLabels[item.movement]}</p>
              <p className="text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleString('my-MM')}{item.note ? ' · ' + item.note : ''}</p>
            </div>
          </div>
          <p className="shrink-0 font-mono text-xs font-semibold">{inbound ? '+' : '−'}{formatMassWithMyanmar(item.quantityGrams, gramStandard)}</p>
        </article>;
      })}
    </div>
    <p className="text-[10px] leading-relaxed text-amber-600">သတိပြုရန် — ဤလက်ကျန်သည် စာရင်းသွင်းထားသော အလေးချိန်အပေါ် အခြေခံသည်။ ရွှေပဲရည်၊ သတ္တုသန့်စင်မှုနှင့် အလုပ်လုပ်စဉ် အလေးချိန်ဆုံးရှုံးမှုကို အလိုအလျောက် မတွက်ပါ။ စာရင်းများသည် ဤဖုန်း/Browser ၏ local storage ထဲတွင်သာ သိမ်းထားသည်။</p>
  </section>;
}
