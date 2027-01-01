import { describe, expect, it } from 'vitest';
import { calculateAlloyBlend, calculateProcessLoss, calculateRequiredInputMass, finenessToKarat, finenessToMyanmarPae, karatToFineness, myanmarPaeToFineness } from './alloyCalculations';

describe('purity scale conversions', () => {
  it('keeps Myanmar 16-pae and international 24-karat scales explicit', () => {
    expect(myanmarPaeToFineness(16)).toBe(1);
    expect(karatToFineness(24)).toBe(1);
    expect(myanmarPaeToFineness(15)).toBeCloseTo(15 / 16);
    expect(karatToFineness(18)).toBeCloseTo(18 / 24);
    expect(finenessToMyanmarPae(0.9375)).toBe(15);
    expect(finenessToKarat(0.75)).toBe(18);
  });
});
describe('alloy blending', () => {
  it('calculates pure gold addition to raise 15 pae to 15.5 pae', () => {
    const result = calculateAlloyBlend({ existingMassGrams: 15, existingPurity: myanmarPaeToFineness(15), additionPurity: 1, targetPurity: myanmarPaeToFineness(15.5) });
    expect(result.additionMassGrams).toBeCloseTo(15, 10);
    expect(result.finalMassGrams).toBeCloseTo(30, 10);
    expect(result.finalFineGoldGrams / result.finalMassGrams).toBeCloseTo(15.5 / 16, 10);
  });
  it('calculates zero-gold alloy addition to lower 16 pae to 15 pae', () => {
    const result = calculateAlloyBlend({ existingMassGrams: 16, existingPurity: 1, additionPurity: 0, targetPurity: myanmarPaeToFineness(15) });
    expect(result.additionMassGrams).toBeCloseTo(16 / 15, 10);
    expect(result.finalMassGrams).toBeCloseTo(17.0666666667, 8);
    expect(result.finalFineGoldGrams / result.finalMassGrams).toBeCloseTo(15 / 16, 10);
  });
  it('rejects unreachable targets and invalid purity', () => {
    expect(() => calculateAlloyBlend({ existingMassGrams: 10, existingPurity: 0.8, additionPurity: 0.5, targetPurity: 0.9 })).toThrow(RangeError);
    expect(() => myanmarPaeToFineness(17)).toThrow(RangeError);
    expect(() => karatToFineness(25)).toThrow(RangeError);
    expect(() => calculateAlloyBlend({ existingMassGrams: 10, existingPurity: 0.8, additionPurity: 1, targetPurity: 1 })).toThrow(RangeError);
  });
});
describe('workshop process loss', () => {
  it('estimates finished mass and loss from raw input', () => {
    const result = calculateProcessLoss(10, 5);
    expect(result.expectedLossGrams).toBeCloseTo(0.5);
    expect(result.expectedFinishedMassGrams).toBeCloseTo(9.5);
  });
  it('calculates raw input required for a target finished mass', () => {
    const result = calculateRequiredInputMass(9.5, 5);
    expect(result.requiredInputMassGrams).toBeCloseTo(10);
    expect(result.expectedLossGrams).toBeCloseTo(0.5);
  });
  it('rejects 100 percent loss and non-positive mass', () => {
    expect(() => calculateProcessLoss(10, 100)).toThrow(RangeError);
    expect(() => calculateRequiredInputMass(0, 5)).toThrow(RangeError);
  });
});
