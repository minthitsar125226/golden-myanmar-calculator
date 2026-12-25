import { describe, expect, it } from 'vitest';
import {
  appendInventoryTransaction, createInventoryTransaction, exportInventoryCsv,
  inventoryBalance, parseInventoryTransactions, validateInventoryTransaction,
} from './workshopInventory';
const purchase = { material: 'gold' as const, movement: 'purchase' as const, quantityGrams: 10, note: 'opening stock' };
describe('workshop inventory ledger', () => {
  it('records purchases and calculates material-specific balances', () => {
    const rows = [createInventoryTransaction(purchase)];
    expect(inventoryBalance(rows, 'gold')).toBe(10);
    expect(inventoryBalance(rows, 'copper')).toBe(0);
  });
  it('subtracts consumption and adds returned scrap as separate entries', () => {
    const bought = [createInventoryTransaction(purchase)];
    const used = appendInventoryTransaction(bought, { ...purchase, movement: 'consumption', quantityGrams: 3 });
    const returned = appendInventoryTransaction(used, { ...purchase, movement: 'scrap-return', quantityGrams: 0.4 });
    expect(inventoryBalance(returned, 'gold')).toBeCloseTo(7.4);
  });
  it('rejects negative, zero and non-finite quantities', () => {
    expect(() => validateInventoryTransaction({ ...purchase, quantityGrams: 0 })).toThrow();
    expect(() => validateInventoryTransaction({ ...purchase, quantityGrams: -1 })).toThrow();
    expect(() => validateInventoryTransaction({ ...purchase, quantityGrams: Number.NaN })).toThrow();
  });
  it('prevents an outgoing transaction from exceeding available stock', () => {
    expect(() => appendInventoryTransaction([], { ...purchase, movement: 'consumption' })).toThrow(/insufficient/i);
  });
  it('retains job order references in linked inventory records and CSV', () => {
    const row = appendInventoryTransaction([createInventoryTransaction(purchase)], {
      material: 'gold', movement: 'consumption', quantityGrams: 1, note: 'job', jobOrderId: 'job-123',
    });
    expect(row[0].jobOrderId).toBe('job-123');
    expect(exportInventoryCsv(row)).toContain('job-123');
  });
  it('rejects whitespace-only job order references', () => {
    expect(() => validateInventoryTransaction({ ...purchase, jobOrderId: '   ' })).toThrow(/job order/i);
  });
  it('drops invalid timestamps and duplicate IDs when parsing persisted records', () => {
    const valid = createInventoryTransaction(purchase, new Date('2026-01-01T00:00:00.000Z'));
    const invalidDate = { ...valid, id: 'invalid-date', createdAt: 'not-a-date' };
    const duplicate = { ...valid, quantityGrams: 99 };
    expect(parseInventoryTransactions(JSON.stringify([valid, invalidDate, duplicate]))).toEqual([valid]);
  });
  it('parses damaged storage safely and exports Myanmar CSV with BOM', () => {
    expect(parseInventoryTransactions('{')).toEqual([]);
    const csv = exportInventoryCsv([createInventoryTransaction(purchase)]);
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    expect(csv).toContain('ဝယ်ယူအဝင်');
  });
});
