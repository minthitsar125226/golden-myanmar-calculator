import { describe, expect, it } from 'vitest';
import { calculateGoldCopperSilverAlloy } from './goldAlloyComposition';

const oneKyat = { kyat: 1, pae: 0, yway: 0, point: 0 };
describe('gold copper silver mass balance', () => {
  it('calculates one kyat gold plus copper and silver using the selected gram convention', () => {
    const result = calculateGoldCopperSilverAlloy({
      goldWeight: oneKyat, goldPurityPae: 16, copperGrams: 1, silverGrams: 2, gramStandard: 'old',
    });
    expect(result.goldMassGrams).toBeCloseTo(16.606);
    expect(result.totalMassGrams).toBeCloseTo(19.606);
    expect(result.finalPurityPae).toBeCloseTo(16 * 16.606 / 19.606);
    expect(result.totalWeight.kyat).toBe(1);
    expect(result.copperPercent + result.silverPercent + result.goldPercent).toBeCloseTo(100);
  });
  it('uses different explicitly selected kyat gram conventions', () => {
    const oldResult = calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 16, copperGrams: 0, silverGrams: 0, gramStandard: 'old' });
    const newResult = calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 16, copperGrams: 0, silverGrams: 0, gramStandard: 'new' });
    expect(oldResult.totalMassGrams).toBeCloseTo(16.606);
    expect(newResult.totalMassGrams).toBeCloseTo(16.329);
  });
  it('indicates relative copper or silver influence without claiming exact color', () => {
    const copper = calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 16, copperGrams: 3, silverGrams: 1, gramStandard: 'old' });
    const silver = calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 16, copperGrams: 1, silverGrams: 3, gramStandard: 'old' });
    expect(copper.colorTendency).toBe('ကြေးနီသက်ရောက်မှု ပိုများ');
    expect(silver.colorTendency).toBe('ငွေသက်ရောက်မှု ပိုများ');
  });
  it('rejects invalid purity, negative additions, and zero gold weight', () => {
    expect(() => calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 17, copperGrams: 1, silverGrams: 1, gramStandard: 'old' })).toThrow(RangeError);
    expect(() => calculateGoldCopperSilverAlloy({ goldWeight: oneKyat, goldPurityPae: 16, copperGrams: -1, silverGrams: 1, gramStandard: 'old' })).toThrow(RangeError);
    expect(() => calculateGoldCopperSilverAlloy({ goldWeight: { kyat: 0, pae: 0, yway: 0, point: 0 }, goldPurityPae: 16, copperGrams: 1, silverGrams: 1, gramStandard: 'old' })).toThrow(RangeError);
  });
});
