import { describe, expect, it } from 'vitest';
import { createAlloyTrial, type AlloyTrial } from './alloyTrialDatabase';
import { createInventoryTransaction, type InventoryTransaction } from './workshopInventory';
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
    expect(restored.version).toBe(1);
    expect(restored.alloyTrials).toEqual([trial]);
    expect(restored.inventoryTransactions).toEqual([inventory]);
  });
  it('rejects malformed JSON, wrong app, unsupported versions and invalid rows', () => {
    expect(() => parseWorkshopBackup('{')).toThrow(/JSON/i);
    const backup = createWorkshopBackup([trial], [inventory]);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, app: 'other' }))).toThrow(/version/i);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, version: 99 }))).toThrow(/version/i);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, inventoryTransactions: [{ ...inventory, quantityGrams: -2 }] }))).toThrow(/ကုန်ကြမ်း/);
    expect(() => parseWorkshopBackup(JSON.stringify({ ...backup, alloyTrials: [{ ...trial, goldPurityPae: 99 }] }))).toThrow(/သတ္တုစပ်/);
  });
  it('restores both datasets into their original storage keys', () => {
    const storage = memoryStorage();
    const backup = createWorkshopBackup([trial], [inventory]);
    restoreWorkshopBackup(storage, backup);
    expect(JSON.parse(storage.getItem('goldsmith-alloy-trials-v1') || '[]')).toEqual([trial]);
    expect(JSON.parse(storage.getItem('goldsmith-workshop-inventory-v1') || '[]')).toEqual([inventory]);
  });
  it('rolls back the first write if the second storage write fails', () => {
    const storage = memoryStorage({
      'goldsmith-alloy-trials-v1': '[{"old":"trial"}]',
      'goldsmith-workshop-inventory-v1': '[{"old":"stock"}]',
    });
    const originalSet = storage.setItem;
    let calls = 0;
    storage.setItem = (key, value) => {
      calls += 1;
      if (calls === 2) throw new Error('quota exceeded');
      originalSet(key, value);
    };
    const backup = createWorkshopBackup([trial], [inventory]);
    expect(() => restoreWorkshopBackup(storage, backup)).toThrow(/quota/i);
    expect(storage.getItem('goldsmith-alloy-trials-v1')).toBe('[{"old":"trial"}]');
    expect(storage.getItem('goldsmith-workshop-inventory-v1')).toBe('[{"old":"stock"}]');
  });
});
