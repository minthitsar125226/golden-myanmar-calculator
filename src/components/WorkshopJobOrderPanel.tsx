import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Play, CheckCircle2, Plus, PackageCheck } from 'lucide-react';
import { GoldMassInput } from '@/components/GoldMassInput';
import { formatMassWithMyanmar, type GramStandard } from '@/lib/goldUtils';
import {
  appendInventoryTransaction, inventoryBalance, parseInventoryTransactions,
  WORKSHOP_INVENTORY_STORAGE_KEY, type InventoryMaterial, type InventoryTransaction,
} from '@/lib/workshopInventory';
import {
  createJobOrder, parseJobOrders, summarizeJobOrderMass, summarizeJobOrderMaterials,
  updateJobOrder, validateJobOrderScrapReturn, WORKSHOP_JOB_ORDERS_STORAGE_KEY, type JobOrderStatus, type WorkshopJobOrder,
} from '@/lib/workshopJobOrders';

const materialLabels: Record<InventoryMaterial, string> = { gold: 'ရွှေ', copper: 'ကြေးနီ', silver: 'ငွေ' };
const statusLabels: Record<JobOrderStatus, string> = { planned: 'စီစဉ်ထား', 'in-progress': 'လုပ်ဆောင်နေ', completed: 'ပြီးစီး', cancelled: 'ပယ်ဖျက်' };
function readOrders(): WorkshopJobOrder[] {
  try { return parseJobOrders(localStorage.getItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY)); } catch { return []; }
}
function readTransactions(): InventoryTransaction[] {
  try { return parseInventoryTransactions(localStorage.getItem(WORKSHOP_INVENTORY_STORAGE_KEY)); } catch { return []; }
}
export function WorkshopJobOrderPanel() {
  const [orders, setOrders] = useState<WorkshopJobOrder[]>(readOrders);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>(readTransactions);
  useEffect(() => {
    const refresh = () => setTransactions(readTransactions());
    window.addEventListener('workshop-inventory-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('workshop-inventory-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const [title, setTitle] = useState('');
  const [productType, setProductType] = useState('');
  const [customerReference, setCustomerReference] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [material, setMaterial] = useState<InventoryMaterial>('gold');
  const [movement, setMovement] = useState<'consumption' | 'scrap-return'>('consumption');
  const [quantity, setQuantity] = useState(0);
  const [gramStandard, setGramStandard] = useState<GramStandard>('old');
  const [finishedWeight, setFinishedWeight] = useState(0);
  const selected = orders.find(order => order.id === selectedId) ?? null;
  const summary = useMemo(() => selected ? summarizeJobOrderMass(selected, transactions) : null, [selected, transactions]);
  const materialSummary = useMemo(() => selected ? summarizeJobOrderMaterials(selected.id, transactions) : [], [selected, transactions]);
  const persistOrders = (next: WorkshopJobOrder[]) => {
    try {
      localStorage.setItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY, JSON.stringify(next));
      setOrders(next);
    } catch { window.alert('အလုပ်အမိန့်စာရင်း သိမ်းဆည်းမရပါ။ Storage နေရာလွတ်ကို စစ်ဆေးပါ။'); }
  };
  const create = () => {
    try {
      const order = createJobOrder({
        title, productType, customerReference: customerReference.trim(),
        status: 'planned', finishedWeightGrams: null, notes: notes.trim(),
      });
      persistOrders([order, ...orders]);
      setSelectedId(order.id);
      setTitle(''); setProductType(''); setCustomerReference(''); setNotes('');
    } catch (error) { window.alert(error instanceof Error ? error.message : 'အလုပ်အမိန့် ဖန်တီးမရပါ။'); }
  };
  const updateStatus = (status: JobOrderStatus) => {
    if (!selected) return;
    try {
      const patch = status === 'completed'
        ? { status, finishedWeightGrams: finishedWeight }
        : { status };
      const nextOrder = updateJobOrder(selected, patch);
      persistOrders(orders.map(order => order.id === selected.id ? nextOrder : order));
    } catch (error) { window.alert(error instanceof Error ? error.message : 'အခြေအနေပြောင်းမရပါ။'); }
  };
  const addMaterial = () => {
    if (!selected || selected.status !== 'in-progress') return;
    try {
      if (movement === 'scrap-return') validateJobOrderScrapReturn(selected.id, material, quantity, transactions);
      const next = appendInventoryTransaction(transactions, {
        material, movement, quantityGrams: quantity,
        note: `Job: ${selected.title}`, jobOrderId: selected.id,
      });
      localStorage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, JSON.stringify(next));
      setTransactions(next);
      window.dispatchEvent(new Event('workshop-inventory-updated'));
      setQuantity(0);
    } catch (error) { window.alert(error instanceof Error ? error.message : 'ကုန်ကြမ်းစာရင်း မသိမ်းနိုင်ပါ။'); }
  };
  return <section className="space-y-3 border-t border-border pt-4">
    <div>
      <h2 className="flex items-center gap-2 text-sm font-bold text-primary"><ClipboardList size={16}/> ၉။ ထုတ်လုပ်မှုအလုပ်အမိန့် (Job Order)</h2>
      <p className="mt-1 text-xs text-muted-foreground">အလုပ်တစ်ခုစီအလိုက် ကုန်ကြမ်းသုံးစွဲမှု၊ အကျန်ပြန်ဝင်မှုနှင့် ပြီးစီးပစ္စည်းအလေးချိန်ကို ချိတ်ဆက်မှတ်တမ်းတင်ပါ။</p>
    </div>
    <div className="space-y-2 rounded-lg bg-muted/40 p-3">
      <p className="text-xs font-semibold">အလုပ်အမိန့်အသစ်</p>
      <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="အလုပ်အမည် / ဘောင်ချာအမှတ်" className="w-full rounded-lg bg-background p-2.5 text-sm"/>
      <input value={productType} onChange={e=>setProductType(e.target.value)} placeholder="ပစ္စည်းအမျိုးအစား (ဥပမာ - လက်စွပ်)" className="w-full rounded-lg bg-background p-2.5 text-sm"/>
      <div className="grid grid-cols-2 gap-2">
        <input value={customerReference} onChange={e=>setCustomerReference(e.target.value)} placeholder="ဖောက်သည်ရည်ညွှန်း (ရွေးချယ်)" className="min-w-0 rounded-lg bg-background p-2.5 text-xs"/>
        <input value={notes} onChange={e=>setNotes(e.target.value)} placeholder="မှတ်ချက် (ရွေးချယ်)" className="min-w-0 rounded-lg bg-background p-2.5 text-xs"/>
      </div>
      <button type="button" onClick={create} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-2.5 text-xs font-semibold text-primary-foreground"><Plus size={15}/> အလုပ်အမိန့် ဖန်တီးမည်</button>
    </div>
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-xs font-semibold">အလုပ်အမိန့်စာရင်း ({orders.length})</h3>
      <select aria-label="အလုပ်အမိန့်ရွေးရန်" value={selectedId} onChange={e=>setSelectedId(e.target.value)} className="max-w-[65%] rounded-lg bg-muted p-2 text-xs">
        <option value="">အလုပ်ရွေးချယ်ပါ</option>
        {orders.map(order=><option key={order.id} value={order.id}>{order.title} · {statusLabels[order.status]}</option>)}
      </select>
    </div>
    {orders.length===0 && <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">အလုပ်အမိန့်မရှိသေးပါ။ အထက်ပါနေရာမှ စတင်ဖန်တီးပါ။</p>}
    {selected && summary && <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-sm font-semibold">{selected.title}</p><p className="text-[10px] text-muted-foreground">{selected.productType}{selected.customerReference ? ' · '+selected.customerReference : ''}</p></div>
        <span className="rounded-full bg-muted px-2 py-1 text-[10px]">{statusLabels[selected.status]}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {materialSummary.map(row=><div key={row.material} className="rounded-lg bg-muted/60 p-2"><p className="text-[10px] text-muted-foreground">{materialLabels[row.material]}</p><p className="font-mono text-xs font-semibold">{formatMassWithMyanmar(row.netUsedGrams, gramStandard)}</p><p className="text-[9px] text-muted-foreground">သုံး {row.consumedGrams.toFixed(3)}g · ပြန် {row.returnedGrams.toFixed(3)}g</p></div>)}
      </div>
      <div className="space-y-1 rounded-lg bg-muted/40 p-2.5 text-xs">
        <p>စုစုပေါင်းထုတ်သုံး — <strong>{formatMassWithMyanmar(summary.consumedGrams, gramStandard)}</strong></p>
        <p>အကျန်ပြန်ဝင် — <strong>{formatMassWithMyanmar(summary.returnedScrapGrams, gramStandard)}</strong></p>
        <p>အသားတင်သုံးစွဲ — <strong>{formatMassWithMyanmar(summary.netMaterialUsedGrams, gramStandard)}</strong></p>
        <p>ပြီးစီးပစ္စည်း — <strong>{summary.finishedWeightGrams === null ? 'မထည့်ရသေး' : formatMassWithMyanmar(summary.finishedWeightGrams, gramStandard)}</strong></p>
        {summary.unaccountedDifferenceGrams !== null && <p>စာရင်းမညီမျှမှု — <strong>{summary.unaccountedDifferenceGrams > 0 ? '+' : '−'}{formatMassWithMyanmar(Math.abs(summary.unaccountedDifferenceGrams), gramStandard)}</strong></p>}
      </div>
      {selected.status === 'planned' && <button type="button" onClick={()=>updateStatus('in-progress')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-2.5 text-xs font-semibold text-primary-foreground"><Play size={14}/> အလုပ်စတင်မည်</button>}
      {selected.status === 'in-progress' && <>
        <div className="space-y-2 rounded-lg bg-muted/40 p-3">
          <p className="text-xs font-semibold">အလုပ်အတွက် ကုန်ကြမ်းစာရင်း</p>
          <div className="grid grid-cols-3 gap-2">
            <select value={material} onChange={e=>setMaterial(e.target.value as InventoryMaterial)} className="min-w-0 rounded-lg bg-background p-2 text-xs"><option value="gold">ရွှေ</option><option value="copper">ကြေးနီ</option><option value="silver">ငွေ</option></select>
            <select value={movement} onChange={e=>setMovement(e.target.value as typeof movement)} className="min-w-0 rounded-lg bg-background p-2 text-xs"><option value="consumption">ထုတ်သုံး</option><option value="scrap-return">အကျန်ပြန်</option></select>
            <div className="col-span-3 space-y-2"><label className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground"><span>၁ ကျပ်သား ဂရမ်စံနှုန်း</span><select value={gramStandard} onChange={e=>setGramStandard(e.target.value as GramStandard)} className="rounded-md bg-muted px-2 py-1"><option value="old">16.606 g</option><option value="new">16.329 g</option></select></label><GoldMassInput label="ထုတ်သုံး / အကျန်ပြန်ပမာဏ" valueGrams={quantity} onChange={setQuantity} gramStandard={gramStandard} showStandardSelect={false}/></div>
          </div>
          <p className="text-[10px] text-muted-foreground">လက်ကျန် ရွှေ {inventoryBalance(transactions,'gold').toFixed(3)}g · ကြေးနီ {inventoryBalance(transactions,'copper').toFixed(3)}g · ငွေ {inventoryBalance(transactions,'silver').toFixed(3)}g</p>
          <button type="button" onClick={addMaterial} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-2.5 text-xs font-semibold text-primary-foreground"><PackageCheck size={14}/> အလုပ်နှင့်ချိတ်ဆက်သိမ်းမည်</button>
        </div>
        <div className="space-y-2 rounded-lg border border-border p-3">
          <GoldMassInput label="ပြီးစီးပစ္စည်းအလေးချိန် — အမှန်တကယ်တိုင်းတာရန်" valueGrams={finishedWeight} onChange={setFinishedWeight} gramStandard={gramStandard} showStandardSelect={false}/>
          <button type="button" onClick={()=>updateStatus('completed')} className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary p-2.5 text-xs font-semibold text-primary"><CheckCircle2 size={14}/> ပြီးစီးကြောင်း မှတ်တမ်းတင်မည်</button>
          <button type="button" onClick={()=>updateStatus('cancelled')} className="w-full rounded-lg bg-muted p-2.5 text-xs">အလုပ်ပယ်ဖျက်မည်</button>
        </div>
      </>}
      {selected.status === 'completed' && <p className="text-xs text-emerald-600">အလုပ်ပြီးစီးကြောင်း မှတ်တမ်းတင်ပြီးပါပြီ။ အလေးချိန်ကွာခြားချက်သည် စာရင်းအရတွက်ချက်ထားခြင်းသာဖြစ်ပြီး process loss ကို အလိုအလျောက်မသတ်မှတ်ပါ။</p>}
      {selected.notes && <p className="text-[10px] text-muted-foreground">မှတ်ချက် — {selected.notes}</p>}
    </div>}
    <p className="text-[10px] leading-relaxed text-amber-600">အလုပ်အမိန့်နှင့်ချိတ်ဆက်သော ထုတ်သုံး/အကျန်ပြန်စာရင်းများသည် ကုန်ကြမ်းလက်ကျန်ကိုပါ ပြောင်းလဲစေသည်။ ကွာခြားချက်တွက်ချက်မှုသည် စုစုပေါင်းထုတ်သုံး − အကျန်ပြန် − ပြီးစီးပစ္စည်းအလေးချိန် ဖြစ်သည်။ အခြားထပ်ထည့်သည့်ပစ္စည်း၊ အပိုင်းအစ သို့မဟုတ် တိုင်းတာမှုကွာခြားချက်များ ပါဝင်နိုင်သဖြင့် ဆုံးရှုံးမှုအတည်ပြုချက်အဖြစ် မယူဆပါနှင့်။</p>
  </section>;
}
