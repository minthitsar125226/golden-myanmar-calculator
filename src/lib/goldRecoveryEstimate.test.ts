import { describe, expect, it } from 'vitest';
import { calculateGoldRecoveryEstimate } from './goldRecoveryEstimate';

describe('gold recovery estimate', () => {
  it('estimates fine gold and recovered 16-pae gold from feedstock', () => {
    const result = calculateGoldRecoveryEstimate({
      inputMassGrams: 100, inputPurityPae: 12, recoveryRatePercent: 95, recoveredPurityPae: 16,
    });
    expect(result.inputFineGoldGrams).toBeCloseTo(75);
    expect(result.recoveredFineGoldGrams).toBeCloseTo(71.25);
    expect(result.recoveredGoldMassGrams).toBeCloseTo(71.25);
    expect(result.estimatedFineGoldLossGrams).toBeCloseTo(3.75);
  });
  it('adjusts gross recovered mass for the selected recovered purity', () => {
    const result = calculateGoldRecoveryEstimate({
      inputMassGrams: 100, inputPurityPae: 12, recoveryRatePercent: 100, recoveredPurityPae: 15,
    });
    expect(result.recoveredFineGoldGrams).toBeCloseTo(75);
    expect(result.recoveredGoldMassGrams).toBeCloseTo(80);
  });
  it('rejects an output purity that would make recovered gross mass exceed feedstock mass', () => {
    expect(() => calculateGoldRecoveryEstimate({
      inputMassGrams: 10, inputPurityPae: 12, recoveryRatePercent: 100, recoveredPurityPae: 10,
    })).toThrow(RangeError);
  });
  it('supports zero recovery but rejects invalid ranges', () => {
    expect(calculateGoldRecoveryEstimate({
      inputMassGrams: 10, inputPurityPae: 10, recoveryRatePercent: 0, recoveredPurityPae: 16,
    }).recoveredGoldMassGrams).toBe(0);
    expect(() => calculateGoldRecoveryEstimate({
      inputMassGrams: 10, inputPurityPae: 17, recoveryRatePercent: 90, recoveredPurityPae: 16,
    })).toThrow(RangeError);
    expect(() => calculateGoldRecoveryEstimate({
      inputMassGrams: 10, inputPurityPae: 10, recoveryRatePercent: 101, recoveredPurityPae: 16,
    })).toThrow(RangeError);
    expect(() => calculateGoldRecoveryEstimate({
      inputMassGrams: 10, inputPurityPae: 10, recoveryRatePercent: 90, recoveredPurityPae: 0,
    })).toThrow(RangeError);
  });
});
