import type { InventoryMaterial } from './workshopInventory';

export type JobOrderStatus = 'planned' | 'in-progress' | 'completed' | 'cancelled';
export interface WorkshopJobOrder {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  productType: string;
  customerReference: string;
  status: JobOrderStatus;
  finishedWeightGrams: number | null;
  notes: string;
}
export const WORKSHOP_JOB_ORDERS_STORAGE_KEY = 'goldsmith-workshop-job-orders-v1';
export interface JobOrderMaterialSummary {
  material: InventoryMaterial;
  consumedGrams: number;
  returnedGrams: number;
  netUsedGrams: number;
}
export interface JobOrderMassSummary {
  consumedGrams: number;
  returnedScrapGrams: number;
  netMaterialUsedGrams: number;
  finishedWeightGrams: number | null;
  unaccountedDifferenceGrams: number | null;
}
const STATUSES: JobOrderStatus[] = ['planned', 'in-progress', 'completed', 'cancelled'];
const MATERIALS: InventoryMaterial[] = ['gold', 'copper', 'silver'];
export function validateJobOrder(input: Omit<WorkshopJobOrder, 'id' | 'createdAt' | 'updatedAt'>): void {
  if (typeof input.title !== 'string' || !input.title.trim()) throw new RangeError('အလုပ်အမည် ထည့်ပါ။');
  if (typeof input.productType !== 'string' || !input.productType.trim()) throw new RangeError('ပစ္စည်းအမျိုးအစား ထည့်ပါ။');
  if (!STATUSES.includes(input.status)) throw new RangeError('အလုပ်အခြေအနေ မမှန်ပါ။');
  if (input.status === 'completed' && input.finishedWeightGrams === null) throw new RangeError('ပြီးစီးပစ္စည်းအလေးချိန် ထည့်ပါ။');
  if (input.finishedWeightGrams !== null &&
      (!Number.isFinite(input.finishedWeightGrams) || input.finishedWeightGrams <= 0)) {
    throw new RangeError('ပြီးစီးပစ္စည်းအလေးချိန်သည် သုညထက်ကြီးရမည်။');
  }
  if (typeof input.customerReference !== 'string' || typeof input.notes !== 'string') {
    throw new TypeError('မှတ်ချက်အချက်အလက် မမှန်ပါ။');
  }
}
export function createJobOrder(
  input: Omit<WorkshopJobOrder, 'id' | 'createdAt' | 'updatedAt'>,
  now = new Date(),
): WorkshopJobOrder {
  validateJobOrder(input);
  return {
    ...input,
    id: globalThis.crypto?.randomUUID?.() ?? `job-${now.getTime()}-${Math.random().toString(36).slice(2)}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}
export function updateJobOrder(
  order: WorkshopJobOrder,
  patch: Partial<Pick<WorkshopJobOrder, 'title' | 'productType' | 'customerReference' | 'status' | 'finishedWeightGrams' | 'notes'>>,
  now = new Date(),
): WorkshopJobOrder {
  const next = { ...order, ...patch, updatedAt: now.toISOString() };
  validateJobOrder({
    title: next.title, productType: next.productType, customerReference: next.customerReference,
    status: next.status, finishedWeightGrams: next.finishedWeightGrams, notes: next.notes,
  });
  return next;
}
export function parseJobOrders(raw: string | null): WorkshopJobOrder[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seenIds = new Set<string>();
    return value.filter((item): item is WorkshopJobOrder => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      const row = item as Partial<WorkshopJobOrder>;
      if (typeof row.id !== 'string' || !row.id.trim() ||
          typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) ||
          typeof row.updatedAt !== 'string' || !Number.isFinite(Date.parse(row.updatedAt))) return false;
      try {
        validateJobOrder({
          title: row.title as string, productType: row.productType as string,
          customerReference: row.customerReference as string, status: row.status as JobOrderStatus,
          finishedWeightGrams: row.finishedWeightGrams as number | null, notes: row.notes as string,
        });
        if (seenIds.has(row.id)) return false;
        seenIds.add(row.id);
        return true;
      } catch { return false; }
    });
  } catch { return []; }
}
export function summarizeJobOrderMaterials(
  orderId: string,
  transactions: Array<{ jobOrderId?: string; material: InventoryMaterial; movement: string; quantityGrams: number }>,
): JobOrderMaterialSummary[] {
  return MATERIALS.map(material => {
    const rows = transactions.filter(row => row.jobOrderId === orderId && row.material === material);
    const consumedGrams = rows.filter(row => row.movement === 'consumption').reduce((sum, row) => sum + row.quantityGrams, 0);
    const returnedGrams = rows.filter(row => row.movement === 'scrap-return').reduce((sum, row) => sum + row.quantityGrams, 0);
    return { material, consumedGrams, returnedGrams, netUsedGrams: consumedGrams - returnedGrams };
  });
}
export function summarizeJobOrderMass(
  order: WorkshopJobOrder,
  transactions: Array<{ jobOrderId?: string; movement: string; quantityGrams: number }>,
): JobOrderMassSummary {
  const rows = transactions.filter(row => row.jobOrderId === order.id);
  const consumedGrams = rows.filter(row => row.movement === 'consumption').reduce((sum, row) => sum + row.quantityGrams, 0);
  const returnedScrapGrams = rows.filter(row => row.movement === 'scrap-return').reduce((sum, row) => sum + row.quantityGrams, 0);
  const netMaterialUsedGrams = consumedGrams - returnedScrapGrams;
  return {
    consumedGrams, returnedScrapGrams, netMaterialUsedGrams,
    finishedWeightGrams: order.finishedWeightGrams,
    unaccountedDifferenceGrams: order.finishedWeightGrams === null ? null : netMaterialUsedGrams - order.finishedWeightGrams,
  };
}

export function validateJobOrderScrapReturn(
  orderId: string,
  material: InventoryMaterial,
  returnGrams: number,
  transactions: Array<{ jobOrderId?: string; material: InventoryMaterial; movement: string; quantityGrams: number }>,
): void {
  if (!Number.isFinite(returnGrams) || returnGrams <= 0) throw new RangeError('အကျန်အလေးချိန်သည် သုညထက်ကြီးရမည်။');
  const rows = transactions.filter(row => row.jobOrderId === orderId && row.material === material);
  const consumed = rows.filter(row => row.movement === 'consumption').reduce((sum, row) => sum + row.quantityGrams, 0);
  const returned = rows.filter(row => row.movement === 'scrap-return').reduce((sum, row) => sum + row.quantityGrams, 0);
  if (returnGrams > consumed - returned + 1e-9) {
    throw new RangeError('ဤအလုပ်အတွက် ထုတ်သုံးထားသော ပမာဏထက် အကျန်ပြန်ဝင်မှု မကျော်ရပါ။');
  }
}
