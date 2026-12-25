import { describe, expect, it } from 'vitest';
import { appendInventoryTransaction, inventoryBalance } from './workshopInventory';
import {
  createJobOrder, parseJobOrders, summarizeJobOrderMass, summarizeJobOrderMaterials,
  updateJobOrder, validateJobOrderScrapReturn,
} from './workshopJobOrders';
describe('workshop job orders', () => {
  const order = createJobOrder({
    title: 'Order-001', productType: 'လက်စွပ်', customerReference: 'REF-1',
    status: 'planned', finishedWeightGrams: null, notes: '',
  }, new Date('2026-02-01T00:00:00.000Z'));
  it('validates required job order details and parses stored records', () => {
    expect(() => createJobOrder({
      title: ' ', productType: 'လက်စွပ်', customerReference: '',
      status: 'planned', finishedWeightGrams: null, notes: '',
    })).toThrow();
    expect(parseJobOrders(JSON.stringify([order]))).toEqual([order]);
    expect(parseJobOrders('{')).toEqual([]);
  });
  it('drops duplicate IDs and malformed records when parsing stored orders', () => {
    expect(parseJobOrders(JSON.stringify([order, { ...order, title: 'duplicate' }]))).toEqual([order]);
    expect(parseJobOrders(JSON.stringify([{ ...order, id: ' ', createdAt: 'invalid' }]))).toEqual([]);
  });
  it('tracks material issue and scrap return against one order and global stock', () => {
    const initial = [
      { id: 'gold-stock', createdAt: '2026-01-01T00:00:00.000Z', material: 'gold' as const, movement: 'purchase' as const, quantityGrams: 20, note: '' },
      { id: 'silver-stock', createdAt: '2026-01-01T00:00:00.000Z', material: 'silver' as const, movement: 'purchase' as const, quantityGrams: 5, note: '' },
    ];
    const issued = appendInventoryTransaction(initial, {
      material: 'gold', movement: 'consumption', quantityGrams: 4, note: 'job', jobOrderId: order.id,
    });
    const returned = appendInventoryTransaction(issued, {
      material: 'gold', movement: 'scrap-return', quantityGrams: 0.5, note: 'job scrap', jobOrderId: order.id,
    });
    expect(inventoryBalance(returned, 'gold')).toBe(16.5);
    expect(summarizeJobOrderMaterials(order.id, returned).find(row => row.material === 'gold')).toEqual({
      material: 'gold', consumedGrams: 4, returnedGrams: 0.5, netUsedGrams: 3.5,
    });
    expect(summarizeJobOrderMass(order, returned).netMaterialUsedGrams).toBe(3.5);
    expect(() => validateJobOrderScrapReturn(order.id, 'gold', 3.6, returned)).toThrow(/ထုတ်သုံးထားသော/);
    expect(() => validateJobOrderScrapReturn(order.id, 'gold', 3.5, returned)).not.toThrow();
  });
  it('records finished mass and reports arithmetic difference without labeling it as process loss', () => {
    const active = updateJobOrder(order, { status: 'in-progress' });
    const finished = updateJobOrder(active, { status: 'completed', finishedWeightGrams: 3.2 });
    const rows = [
      { jobOrderId: order.id, movement: 'consumption', quantityGrams: 4 },
      { jobOrderId: order.id, movement: 'scrap-return', quantityGrams: 0.5 },
    ];
    expect(summarizeJobOrderMass(finished, rows).unaccountedDifferenceGrams).toBeCloseTo(0.3);
    expect(finished.status).toBe('completed');
  });
  it('rejects zero or non-finite finished product weight', () => {
    expect(() => updateJobOrder(order, { status: 'completed' })).toThrow(/အလေးချိန်/);
    expect(() => updateJobOrder(order, { finishedWeightGrams: 0 })).toThrow();
    expect(() => updateJobOrder(order, { finishedWeightGrams: Number.POSITIVE_INFINITY })).toThrow();
  });
});
