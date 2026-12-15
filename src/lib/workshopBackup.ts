import {
  ALLOY_TRIALS_STORAGE_KEY, parseAlloyTrials, validateAlloyTrial,
  type AlloyTrial,
} from './alloyTrialDatabase';
import {
  parseInventoryTransactions, validateInventoryTransaction,
  WORKSHOP_INVENTORY_STORAGE_KEY, type InventoryTransaction,
} from './workshopInventory';
import { toTotalPoints } from './goldUtils';

export const WORKSHOP_BACKUP_VERSION = 1 as const;
export interface WorkshopBackup {
  app: 'goldsmith-workshop';
  version: typeof WORKSHOP_BACKUP_VERSION;
  exportedAt: string;
  alloyTrials: AlloyTrial[];
  inventoryTransactions: InventoryTransaction[];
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
  if (!isRecord(value)) return false;
  const trial = value as unknown as AlloyTrial;
  if (typeof trial.id !== 'string' || !trial.id || typeof trial.createdAt !== 'string' || !validDate(trial.createdAt)) return false;
  if (!['old', 'new'].includes(trial.gramStandard) ||
      !['as-cast', 'annealed', 'cold-worked'].includes(trial.workCondition)) return false;
  if (!trial.goldWeight || !['kyat', 'pae', 'yway', 'point'].every(key =>
    typeof trial.goldWeight[key as keyof typeof trial.goldWeight] === 'number' &&
    Number.isFinite(trial.goldWeight[key as keyof typeof trial.goldWeight]) &&
    trial.goldWeight[key as keyof typeof trial.goldWeight] >= 0)) return false;
  try {
    toTotalPoints(trial.goldWeight);
    validateAlloyTrial({
      name: trial.name, status: trial.status, goldWeight: trial.goldWeight,
      goldPurityPae: trial.goldPurityPae, copperGrams: trial.copperGrams,
      silverGrams: trial.silverGrams, gramStandard: trial.gramStandard,
      theoreticalPurityPae: trial.theoreticalPurityPae,
      measuredPurityPae: trial.measuredPurityPae, observedColor: trial.observedColor,
      workCondition: trial.workCondition, workability: trial.workability,
      processNotes: trial.processNotes, generalNotes: trial.generalNotes,
    });
    return ['observedColor', 'workability', 'processNotes', 'generalNotes'].every(key =>
      typeof trial[key as keyof AlloyTrial] === 'string');
  } catch { return false; }
}
function validateTransaction(value: unknown): value is InventoryTransaction {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id ||
      typeof value.createdAt !== 'string' || !validDate(value.createdAt)) return false;
  try {
    validateInventoryTransaction({
      material: value.material as InventoryTransaction['material'],
      movement: value.movement as InventoryTransaction['movement'],
      quantityGrams: value.quantityGrams as number,
      note: value.note as string,
    });
    return true;
  } catch { return false; }
}
export function createWorkshopBackup(
  alloyTrials: AlloyTrial[],
  inventoryTransactions: InventoryTransaction[],
  now = new Date(),
): WorkshopBackup {
  return {
    app: 'goldsmith-workshop', version: WORKSHOP_BACKUP_VERSION,
    exportedAt: now.toISOString(), alloyTrials, inventoryTransactions,
  };
}
export function serializeWorkshopBackup(backup: WorkshopBackup): string {
  return JSON.stringify(backup, null, 2);
}
export function parseWorkshopBackup(raw: string): WorkshopBackup {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Backup JSON ဖိုင်ကို ဖတ်မရပါ။'); }
  if (!isRecord(parsed) || parsed.app !== 'goldsmith-workshop' ||
      parsed.version !== WORKSHOP_BACKUP_VERSION ||
      typeof parsed.exportedAt !== 'string' || !validDate(parsed.exportedAt) ||
      !Array.isArray(parsed.alloyTrials) || !Array.isArray(parsed.inventoryTransactions)) {
    throw new Error('Backup ဖိုင်အမျိုးအစား သို့မဟုတ် version မကိုက်ညီပါ။');
  }
  if (!parsed.alloyTrials.every(validateTrial)) throw new Error('သတ္တုစပ်စမ်းသပ်မှတ်တမ်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  if (!parsed.inventoryTransactions.every(validateTransaction)) throw new Error('ကုန်ကြမ်းစာရင်းတွင် မမှန်ကန်သောဒေတာ ပါဝင်နေသည်။');
  const ids = new Set<string>();
  for (const row of [...parsed.alloyTrials, ...parsed.inventoryTransactions] as Array<{id:string}>) {
    if (ids.has(row.id)) throw new Error('Backup တွင် ထပ်နေသော ID ပါဝင်နေသည်။');
    ids.add(row.id);
  }
  return parsed as unknown as WorkshopBackup;
}
/** Replace both workshop datasets together; restore original values if either write fails. */
export function restoreWorkshopBackup(storage: WorkshopBackupStorage, backup: WorkshopBackup): void {
  const oldTrials = storage.getItem(ALLOY_TRIALS_STORAGE_KEY);
  const oldInventory = storage.getItem(WORKSHOP_INVENTORY_STORAGE_KEY);
  try {
    storage.setItem(ALLOY_TRIALS_STORAGE_KEY, JSON.stringify(backup.alloyTrials));
    storage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, JSON.stringify(backup.inventoryTransactions));
  } catch (error) {
    try {
      if (oldTrials === null) storage.removeItem(ALLOY_TRIALS_STORAGE_KEY);
      else storage.setItem(ALLOY_TRIALS_STORAGE_KEY, oldTrials);
      if (oldInventory === null) storage.removeItem(WORKSHOP_INVENTORY_STORAGE_KEY);
      else storage.setItem(WORKSHOP_INVENTORY_STORAGE_KEY, oldInventory);
    } catch { /* best-effort rollback; original write error is preserved */ }
    throw error;
  }
}
export function downloadWorkshopBackup(
  backup: WorkshopBackup,
  browser: Pick<Window, 'URL' | 'Blob' | 'document'> = window,
): void {
  const blob = new browser.Blob([serializeWorkshopBackup(backup)], { type: 'application/json;charset=utf-8' });
  const url = browser.URL.createObjectURL(blob);
  const anchor = browser.document.createElement('a');
  anchor.href = url;
  anchor.download = `goldsmith-workshop-backup-${backup.exportedAt.slice(0, 10)}.json`;
  anchor.click();
  browser.URL.revokeObjectURL(url);
}
