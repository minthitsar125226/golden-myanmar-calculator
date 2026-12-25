import {
  ALLOY_TRIALS_STORAGE_KEY, parseAlloyTrials, validateAlloyTrial,
  type AlloyTrial,
} from './alloyTrialDatabase';
import {
  parseInventoryTransactions, validateInventoryTransaction,
  WORKSHOP_INVENTORY_STORAGE_KEY, type InventoryTransaction,
} from './workshopInventory';
import {
  calculateObservedRecoveryRate,
  type GoldRecoveryTrial,
  GOLD_RECOVERY_TRIALS_STORAGE_KEY,
} from './goldRecoveryTrialDatabase';
import { parseJobOrders, WORKSHOP_JOB_ORDERS_STORAGE_KEY, type WorkshopJobOrder } from './workshopJobOrders';

export const WORKSHOP_BACKUP_VERSION = 3 as const;
export interface WorkshopBackup {
  app: 'goldsmith-workshop';
  version: typeof WORKSHOP_BACKUP_VERSION;
  exportedAt: string;
  alloyTrials: AlloyTrial[];
  inventoryTransactions: InventoryTransaction[];
  jobOrders: WorkshopJobOrder[];
  recoveryTrials: GoldRecoveryTrial[];
}
export interface WorkshopBackupStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function validDate(value: string): boolean {
  return Number.isFinite(Date.parse(value));
}
function validateTrial(value: unknown): value is AlloyTrial {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim() ||
      typeof value.createdAt !== 'string' || !validDate(value.createdAt)) return false;
  try {
    validateAlloyTrial(value as unknown as Omit<AlloyTrial, 'id' | 'createdAt'>);
    return true;
  } catch { return false; }
}
function validateTransaction(value: unknown): value is InventoryTransaction {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim() ||
      typeof value.createdAt !== 'string' || !validDate(value.createdAt)) return false;
  try {
    validateInventoryTransaction({
      material: value.material as InventoryTransaction['material'],
      movement: value.movement as InventoryTransaction['movement'],
      quantityGrams: value.quantityGrams as number,
      note: value.note as string,
      ...(value.jobOrderId === undefined ? {} : { jobOrderId: value.jobOrderId as string }),
    });
    return true;
  } catch { return false; }
}
export function createWorkshopBackup(
  alloyTrials: AlloyTrial[],
  inventoryTransactions: InventoryTransaction[],
  now = new Date(),
  jobOrders: WorkshopJobOrder[] = [],
  recoveryTrials: GoldRecoveryTrial[] = [],
): WorkshopBackup {
  return {
    app: 'goldsmith-workshop', version: WORKSHOP_BACKUP_VERSION,
    exportedAt: now.toISOString(), alloyTrials, inventoryTransactions, jobOrders, recoveryTrials,
  };
}
export function serializeWorkshopBackup(backup: WorkshopBackup): string {
  return JSON.stringify(backup, null, 2);
}
export function parseWorkshopBackup(raw: string): WorkshopBackup {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Backup JSON ဖိုင်ကို ဖတ်မရပါ။'); }
  if (!isRecord(parsed) || parsed.app !== 'goldsmith-workshop' ||
      ![1, 2, WORKSHOP_BACKUP_VERSION].includes(parsed.version as number) ||
      typeof parsed.exportedAt !== 'string' || !validDate(parsed.exportedAt) ||
      !Array.isArray(parsed.alloyTrials) || !Array.isArray(parsed.inventoryTransactions)) {
    throw new Error('Backup ဖိုင်အမျိုးအစား သို့မဟုတ် version မကိုက်ညီပါ။');
  }
  if (!parsed.alloyTrials.every(validateTrial)) throw new Error('သတ္တုစပ်စမ်းသပ်မှတ်တမ်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  if (!parsed.inventoryTransactions.every(validateTransaction)) throw new Error('ကုန်ကြမ်းစာရင်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  const jobOrders = parsed.version === 1 ? [] : Array.isArray(parsed.jobOrders) ? parseJobOrders(JSON.stringify(parsed.jobOrders)) : [];
  if ((parsed.version as number) >= 2 && (!Array.isArray(parsed.jobOrders) || jobOrders.length !== parsed.jobOrders.length)) {
    throw new Error('အလုပ်အမိန့်စာရင်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  }
  const recoveryTrials: GoldRecoveryTrial[] = parsed.version < 3
    ? []
    : Array.isArray(parsed.recoveryTrials)
      ? parsed.recoveryTrials.filter((row): row is GoldRecoveryTrial => {
          if (!isRecord(row) || typeof row.id !== 'string' || !row.id.trim() ||
              typeof row.createdAt !== 'string' || !validDate(row.createdAt)) return false;
          try {
            const expected = calculateObservedRecoveryRate({
              inputMassGrams: row.inputMassGrams as number,
              inputPurityPae: row.inputPurityPae as number,
              recoveredMassGrams: row.recoveredMassGrams as number,
              recoveredPurityPae: row.recoveredPurityPae as number,
            });
            return typeof row.recoveryRatePercent === 'number' &&
              Number.isFinite(row.recoveryRatePercent) &&
              Math.abs(expected - row.recoveryRatePercent) <= 0.0001;
          } catch { return false; }
        })
      : [];
  if (parsed.version === 3 && (!Array.isArray(parsed.recoveryTrials) || recoveryTrials.length !== parsed.recoveryTrials.length)) {
    throw new Error('အခေါက်ချွတ်စမ်းသပ်မှတ်တမ်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  }
  const jobOrderIds = new Set(jobOrders.map(order => order.id));
  if (parsed.inventoryTransactions.some((row: InventoryTransaction) => row.jobOrderId !== undefined && !jobOrderIds.has(row.jobOrderId))) {
    throw new Error('ကုန်ကြမ်းစာရင်းတွင် မရှိတော့သော Job Order ကို ရည်ညွှန်းထားသည်။');
  }
  const ids = new Set<string>();
  for (const row of [...parsed.alloyTrials, ...parsed.inventoryTransactions, ...jobOrders, ...recoveryTrials] as Array<{id:string}>) {
    if (ids.has(row.id)) throw new Error('Backup တွင် ထပ်နေသော ID ပါဝင်နေသည်။');
    ids.add(row.id);
  }
  return { ...parsed, version: WORKSHOP_BACKUP_VERSION, jobOrders, recoveryTrials } as unknown as WorkshopBackup;
}
/** Replace all workshop datasets together; validate and roll back if any write fails. */
export function restoreWorkshopBackup(storage: WorkshopBackupStorage, backup: WorkshopBackup): void {
  const validated = parseWorkshopBackup(serializeWorkshopBackup(backup));
  const oldTrials = storage.getItem(ALLOY_TRIALS_STORAGE_KEY);
  const oldInventory = storage.getItem(WORKSHOP_INVENTORY_STORAGE_KEY);
  const oldJobOrders = storage.getItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY);
  const oldRecoveryTrials = storage.getItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY);
  try {
    storage.setItem(ALLOY_TRIALS_STORAGE_KEY, JSON.stringify(validated.alloyTrials));
    storage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, JSON.stringify(validated.inventoryTransactions));
    storage.setItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY, JSON.stringify(validated.jobOrders));
    storage.setItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY, JSON.stringify(validated.recoveryTrials));
  } catch (error) {
    try {
      if (oldTrials === null) storage.removeItem(ALLOY_TRIALS_STORAGE_KEY);
      else storage.setItem(ALLOY_TRIALS_STORAGE_KEY, oldTrials);
      if (oldInventory === null) storage.removeItem(WORKSHOP_INVENTORY_STORAGE_KEY);
      else storage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, oldInventory);
      if (oldJobOrders === null) storage.removeItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY);
      else storage.setItem(WORKSHOP_JOB_ORDERS_STORAGE_KEY, oldJobOrders);
      if (oldRecoveryTrials === null) storage.removeItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY);
      else storage.setItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY, oldRecoveryTrials);
    } catch { /* best-effort rollback; original write error is preserved */ }
    throw error;
  }
}
export function downloadWorkshopBackup(backup: WorkshopBackup): void {
  const blob = new Blob([serializeWorkshopBackup(backup)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `goldsmith-workshop-backup-${backup.exportedAt.slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
