import { describe, expect, it } from 'vitest';
import { calculateGoldCopperSilverAlloy, calculateRequiredCopperSilver } from './goldAlloyComposition';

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

describe('target-purity copper and silver recipe', () => {
  it('splits the required zero-gold addition using the selected copper share', () => {
    const result = calculateRequiredCopperSilver({
      goldMassGrams: 16.606, currentPurityPae: 16, targetPurityPae: 14, copperSharePercent: 50,
    });
    expect(result.totalAdditionGrams).toBeCloseTo(16.606 * (16 / 14 - 1));
    expect(result.copperGrams).toBeCloseTo(result.totalAdditionGrams / 2);
    expect(result.silverGrams).toBeCloseTo(result.totalAdditionGrams / 2);
    expect(result.finalMassGrams).toBeCloseTo(16.606 * 16 / 14);
  });
  it('supports all-copper and all-silver recipes and unchanged purity', () => {
    const copperOnly = calculateRequiredCopperSilver({ goldMassGrams: 10, currentPurityPae: 16, targetPurityPae: 12, copperSharePercent: 100 });
    const silverOnly = calculateRequiredCopperSilver({ goldMassGrams: 10, currentPurityPae: 16, targetPurityPae: 12, copperSharePercent: 0 });
    const unchanged = calculateRequiredCopperSilver({ goldMassGrams: 10, currentPurityPae: 14, targetPurityPae: 14, copperSharePercent: 50 });
    expect(copperOnly.copperGrams).toBeCloseTo(10 / 3);
    expect(copperOnly.silverGrams).toBe(0);
    expect(silverOnly.copperGrams).toBe(0);
    expect(silverOnly.silverGrams).toBeCloseTo(10 / 3);
    expect(unchanged.totalAdditionGrams).toBe(0);
  });
  it('rejects impossible target purity and invalid ratios', () => {
    expect(() => calculateRequiredCopperSilver({ goldMassGrams: 10, currentPurityPae: 14, targetPurityPae: 15, copperSharePercent: 50 })).toThrow(RangeError);
    expect(() => calculateRequiredCopperSilver({ goldMassGrams: 10, currentPurityPae: 14, targetPurityPae: 12, copperSharePercent: 101 })).toThrow(RangeError);
  });
});
