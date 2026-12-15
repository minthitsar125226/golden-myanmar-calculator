import { describe, expect, it } from 'vitest';
import {
  calculateRingStripLength,
  calculateStripMass,
} from './jewelleryEngineering';

describe('jewellery engineering estimates', () => {
  it('uses the neutral-axis diameter for a ring strip', () => {
    const result = calculateRingStripLength({
      innerDiameterMm: 18,
      thicknessMm: 1,
    });
    expect(result).toBeCloseTo(Math.PI * 19, 10);
  });

  it('adds explicit joint and process allowances', () => {
    expect(calculateRingStripLength({
      innerDiameterMm: 18,
      thicknessMm: 1,
      jointAllowanceMm: 0.8,
      processAllowanceMm: 0.2,
    })).toBeCloseTo(Math.PI * 19 + 1, 10);
  });

  it('calculates theoretical strip mass from volume and entered density', () => {
    const result = calculateStripMass({
      lengthMm: 100,
      widthMm: 3,
      thicknessMm: 1,
      densityGPerCm3: 10,
    });
    expect(result.volumeCm3).toBeCloseTo(0.3, 10);
    expect(result.massGrams).toBeCloseTo(3, 10);
  });

  it('rejects zero dimensions and negative allowances', () => {
    expect(() => calculateRingStripLength({
      innerDiameterMm: 0,
      thicknessMm: 1,
    })).toThrow(RangeError);
    expect(() => calculateRingStripLength({
      innerDiameterMm: 18,
      thicknessMm: 1,
      jointAllowanceMm: -1,
    })).toThrow(RangeError);
  });

  it('rejects invalid material density', () => {
    expect(() => calculateStripMass({
      lengthMm: 10,
      widthMm: 2,
      thicknessMm: 1,
      densityGPerCm3: 0,
    })).toThrow(RangeError);
  });
});
