import { describe, expect, it } from 'vitest';
import { createAlloyTrial, type AlloyTrial } from './alloyTrialDatabase';
import { createInventoryTransaction, type InventoryTransaction } from './workshopInventory';
import { createJobOrder } from './workshopJobOrders';\nimport { createGoldRecoveryTrial, GOLD_RECOVERY_TRIALS_STORAGE_KEY } from './goldRecoveryTrialDatabase';
import {
  createWorkshopBackup, parseWorkshopBackup, restoreWorkshopBackup,
  serializeWorkshopBackup,
} from './workshopBackup';
const trial = createAlloyTrial({
  name: 'backup trial', status: 'draft',
  goldWeight: { kyat: 1, pae: 0, yway: 0, point: 0 },
  goldPurityPae: 16, copperGrams: 1, silverGrams: 0,
  gramStandard: 'old', theoreticalPurityPae: 15,
  measuredPurityPae: null, observedColor: '', workCondition: 'annealed',
  workability: '', processNotes: '', generalNotes: '',
}, new Date('2026-01-01T00:00:00.000Z'));
const jobOrder = createJobOrder({ title: 'job one', productType: 'ring', customerReference: '', status: 'planned', finishedWeightGrams: null, notes: '' }, new Date('2026-01-03T00:00:00.000Z'));
const inventory = createInventoryTransaction({
  material: 'gold', movement: 'purchase', quantityGrams: 5, note: 'stock',
}, new Date('2026-01-02T00:00:00.000Z'));
function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    values,
  };
}
describe('workshop backup and restore', () => {
  it('round trips both workshop datasets with a versioned JSON envelope', () => {
    const backup = createWorkshopBackup([trial], [inventory], new Date('2026-01-03T00:00:00.000Z'));
    const restored = parseWorkshopBackup(serializeWorkshopBackup(backup));
    expect(restored.version).toBe(2);
    expect(restored.alloyTrials).toEqual([trial]);
    expect(restored.inventoryTransactions).toEqual([inventory]);
    expect(restored.jobOrders).toEqual([]);
  });
  it('round trips job order records in version 2 backups', () => {
    const backup = createWorkshopBackup([trial], [inventory], new Date('2026-01-04T00:00:00.000Z'), [jobOrder]);
    expect(parseWorkshopBackup(serializeWorkshopBackup(backup)).jobOrders).toEqual([jobOrder]);
  });
  it('includes measured gold recovery trials in version 3 backups and restores them', () => {
    const recovery = createGoldRecoveryTrial({
      inputMassGrams: 100, inputPurityPae: 12, recoveredMassGrams: 71.25, recoveredPurityPae: 16,
    }, new Date('2026-01-05T00:00:00.000Z'));
    const backup = createWorkshopBackup([trial], [inventory], new Date('2026-01-06T00:00:00.000Z'), [jobOrder], [recovery]);
    const restored = parseWorkshopBackup(serializeWorkshopBackup(backup));
    expect(restored.version).toBe(3);
    expect(restored.recoveryTrials).toEqual([recovery]);
    const storage = memoryStorage();
    restoreWorkshopBackup(storage, restored);
    expect(JSON.parse(storage.getItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY) || '[]')).toEqual([recovery]);
  });
  it('rejects inconsistent recovery-rate data in a version 3 backup', () => {
    const recovery = createGoldRecoveryTrial({
      inputMassGrams: 100, inputPurityPae: 12, recoveredMassGrams: 71.25, recoveredPurityPae: 16,
    });
    const backup = createWorkshopBackup([trial], [inventory], new Date(), [], [recovery]);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, recoveryTrials: [{ ...recovery, recoveryRatePercent: 1 }] }))).toThrow(/အခေါက်ချွတ်/);
  });
  it('migrates legacy version 1 backups without losing their datasets', () => {
    const legacy = { app: 'goldsmith-workshop', version: 1, exportedAt: '2026-01-03T00:00:00.000Z', alloyTrials: [trial], inventoryTransactions: [inventory] };
    const migrated = parseWorkshopBackup(JSON.stringify(legacy));
    expect(migrated.version).toBe(2);
    expect(migrated.jobOrders).toEqual([]);
    expect(migrated.recoveryTrials).toEqual([]);
    expect(migrated.alloyTrials).toEqual([trial]);
  });
  it('rejects malformed JSON, wrong app, unsupported versions and invalid rows', () => {
    expect(() => parseWorkshopBackup('{')).toThrow(/JSON/i);
    const backup = createWorkshopBackup([trial], [inventory], new Date(), [jobOrder]);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, app: 'other' }))).toThrow(/version/i);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, version: 99 }))).toThrow(/version/i);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, inventoryTransactions: [{ ...inventory, quantityGrams: -2 }] }))).toThrow(/ကုန်ကြမ်း/);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, alloyTrials: [{ ...trial, goldPurityPae: 99 }] }))).toThrow(/သတ္တုစပ်/);
  });
  it('rejects transactions that reference a missing job order', () => {
    const backup = createWorkshopBackup([trial], [{ ...inventory, jobOrderId: 'missing-job' }]);
    expect(() => parseWorkshopBackup(serializeWorkshopBackup(backup))).toThrow(/မရှိတော့သော Job Order/);
  });
  it('rejects duplicate IDs and invalid datasets before touching storage', () => {
    const storage = memoryStorage({ 'goldsmith-alloy-trials-v1': '[{"kept":true}]' });
    const backup = createWorkshopBackup([trial, { ...trial, name: 'duplicate id' }], [inventory]);
    expect(() => restoreWorkshopBackup(storage, backup)).toThrow(/ထပ်နေသော ID/);
    expect(storage.getItem('goldsmith-alloy-trials-v1')).toBe('[{"kept":true}]');
  });
  it('restores both datasets into their original storage keys', () => {
    const storage = memoryStorage();
    const backup = createWorkshopBackup([trial], [inventory]);
    restoreWorkshopBackup(storage, backup);
    expect(JSON.parse(storage.getItem('goldsmith-alloy-trials-v1') || '[]')).toEqual([trial]);
    expect(JSON.parse(storage.getItem('goldsmith-workshop-inventory-v1') || '[]')).toEqual([inventory]);
    expect(JSON.parse(storage.getItem('goldsmith-workshop-job-orders-v1') || '[]')).toEqual([]);
    expect(JSON.parse(storage.getItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY) || '[]')).toEqual([]);
  });
  it('rolls back the first write if the second storage write fails', () => {
    const storage = memoryStorage({
      'goldsmith-alloy-trials-v1': '[{"old":"trial"}]',
      'goldsmith-workshop-inventory-v1': '[{"old":"stock"}]',
      'goldsmith-workshop-job-orders-v1': '[{"old":"job"}]',
      [GOLD_RECOVERY_TRIALS_STORAGE_KEY]: '[{"old":"recovery"}]',
    });
    const originalSet = storage.setItem;
    let calls = 0;
    storage.setItem = (key, value) => {
      calls += 1;
      if (calls === 2) throw new Error('quota exceeded');
      originalSet(key, value);
    };
    const backup = createWorkshopBackup([trial], [inventory], new Date(), [jobOrder]);
    expect(() => restoreWorkshopBackup(storage, backup)).toThrow(/quota/i);
    expect(storage.getItem('goldsmith-alloy-trials-v1')).toBe('[{"old":"trial"}]');
    expect(storage.getItem('goldsmith-workshop-inventory-v1')).toBe('[{"old":"stock"}]');
    expect(storage.getItem('goldsmith-workshop-job-orders-v1')).toBe('[{"old":"job"}]');
    expect(storage.getItem(GOLD_RECOVERY_TRIALS_STORAGE_KEY)).toBe('[{"old":"recovery"}]');
  });
});
