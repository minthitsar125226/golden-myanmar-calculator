export type InventoryMaterial = 'gold' | 'copper' | 'silver';
export type InventoryMovement = 'purchase' | 'consumption' | 'scrap-return' | 'adjustment-in' | 'adjustment-out';
export interface InventoryTransaction {
  id: string;
  createdAt: string;
  material: InventoryMaterial;
  movement: InventoryMovement;
  quantityGrams: number;
  note: string;
  jobOrderId?: string;
}
export const WORKSHOP_INVENTORY_STORAGE_KEY = 'goldsmith-workshop-inventory-v1';
const MATERIALS: InventoryMaterial[] = ['gold', 'copper', 'silver'];
const MOVEMENTS: InventoryMovement[] = ['purchase', 'consumption', 'scrap-return', 'adjustment-in', 'adjustment-out'];
export function validateInventoryTransaction(input: Omit<InventoryTransaction, 'id' | 'createdAt'>): void {
  if (!MATERIALS.includes(input.material)) throw new RangeError('Unknown inventory material');
  if (!MOVEMENTS.includes(input.movement)) throw new RangeError('Unknown inventory movement');
  if (!Number.isFinite(input.quantityGrams) || input.quantityGrams <= 0) throw new RangeError('Quantity must be greater than zero');
  if (typeof input.note !== 'string') throw new TypeError('Note must be text');
  if ('jobOrderId' in input && input.jobOrderId !== undefined && (typeof input.jobOrderId !== 'string' || !input.jobOrderId.trim())) throw new TypeError('Job order reference is invalid');
}
export function createInventoryTransaction(
  input: Omit<InventoryTransaction, 'id' | 'createdAt'>,
  now = new Date(),
): InventoryTransaction {
  validateInventoryTransaction(input);
  return {
    ...input,
    id: globalThis.crypto?.randomUUID?.() ?? `inventory-${now.getTime()}-${Math.random().toString(36).slice(2)}`,
    createdAt: now.toISOString(),
  };
}
function isTransaction(value: unknown): value is InventoryTransaction {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<InventoryTransaction>;
  return typeof item.id === 'string' && !!item.id.trim() &&
    typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) &&
    MATERIALS.includes(item.material as InventoryMaterial) &&
    MOVEMENTS.includes(item.movement as InventoryMovement) &&
    typeof item.quantityGrams === 'number' && Number.isFinite(item.quantityGrams) &&
    item.quantityGrams > 0 && typeof item.note === 'string' &&
    (item.jobOrderId === undefined || (typeof item.jobOrderId === 'string' && !!item.jobOrderId.trim()));
}
export function parseInventoryTransactions(raw: string | null): InventoryTransaction[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seenIds = new Set<string>();
    return value.filter((item): item is InventoryTransaction => {
      if (!isTransaction(item) || seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
  } catch { return []; }
}
function isInbound(movement: InventoryMovement): boolean {
  return movement === 'purchase' || movement === 'scrap-return' || movement === 'adjustment-in';
}
export function inventoryBalance(
  transactions: InventoryTransaction[],
  material: InventoryMaterial,
): number {
  return transactions.reduce((balance, transaction) => {
    if (transaction.material !== material) return balance;
    return balance + (isInbound(transaction.movement) ? transaction.quantityGrams : -transaction.quantityGrams);
  }, 0);
}
export function appendInventoryTransaction(
  transactions: InventoryTransaction[],
  input: Omit<InventoryTransaction, 'id' | 'createdAt'>,
  now = new Date(),
): InventoryTransaction[] {
  validateInventoryTransaction(input);
  const signedQuantity = isInbound(input.movement) ? input.quantityGrams : -input.quantityGrams;
  const nextBalance = inventoryBalance(transactions, input.material) + signedQuantity;
  if (nextBalance < -1e-9) throw new RangeError('Insufficient material balance');
  return [createInventoryTransaction(input, now), ...transactions];
}
function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function exportInventoryCsv(transactions: InventoryTransaction[]): string {
  const materialLabel: Record<InventoryMaterial, string> = { gold: 'ရွှေ', copper: 'ကြေးနီ', silver: 'ငွေ' };
  const movementLabel: Record<InventoryMovement, string> = {
    purchase: 'ဝယ်ယူအဝင်', consumption: 'ထုတ်လုပ်သုံးစွဲ', 'scrap-return': 'အเศษ/အကျန်ပြန်ဝင်',
    'adjustment-in': 'လက်ကျန်တိုးညှိ', 'adjustment-out': 'လက်ကျန်လျှော့ညှိ',
  };
  const rows = transactions.map(item => [
    item.createdAt, materialLabel[item.material], movementLabel[item.movement],
    item.quantityGrams, item.jobOrderId ?? '', item.note,
  ]);
  return '\uFEFF' + [['ရက်စွဲ', 'ကုန်ကြမ်း', 'အမျိုးအစား', 'ပမာဏ (g)', 'Job Order ID', 'မှတ်ချက်'], ...rows]
    .map(row => row.map(csvCell).join(',')).join('\r\n');
}
