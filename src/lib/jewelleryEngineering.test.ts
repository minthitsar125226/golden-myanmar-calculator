import { describe, expect, it } from 'vitest';
import {
  calculateHollowTubeMass,
  calculateRingStripLength,
  calculateStripMass,
  calculateWireMass,
} from './jewelleryEngineering';

describe('jewellery engineering estimates', () => {
  it('uses neutral-axis diameter for a ring strip', () => {
    expect(calculateRingStripLength({ innerDiameterMm: 18, thicknessMm: 1 }))
      .toBeCloseTo(Math.PI * 19, 10);
  });

  it('adds explicit ring joint and process allowances', () => {
    expect(calculateRingStripLength({
      innerDiameterMm: 18, thicknessMm: 1,
      jointAllowanceMm: 0.8, processAllowanceMm: 0.2,
    })).toBeCloseTo(Math.PI * 19 + 1, 10);
  });

  it('calculates rectangular sheet mass', () => {
    const result = calculateStripMass({
      lengthMm: 100, widthMm: 3, thicknessMm: 1, densityGPerCm3: 10,
    });
    expect(result.volumeCm3).toBeCloseTo(0.3, 10);
    expect(result.massGrams).toBeCloseTo(3, 10);
  });

  it('calculates solid wire mass', () => {
    const result = calculateWireMass({
      diameterMm: 2, lengthMm: 100, densityGPerCm3: 10,
    });
    expect(result.volumeCm3).toBeCloseTo(Math.PI * 100 / 1000, 10);
    expect(result.massGrams).toBeCloseTo(Math.PI, 10);
  });

  it('calculates hollow tube mass by subtracting the inner void', () => {
    const result = calculateHollowTubeMass({
      outerDiameterMm: 4, innerDiameterMm: 2,
      lengthMm: 100, densityGPerCm3: 10,
    });
    expect(result.volumeCm3).toBeCloseTo((Math.PI * 12 * 100 / 4) / 1000, 10);
    expect(result.massGrams).toBeCloseTo(3 * Math.PI, 10);
  });

  it('rejects invalid dimensions, density and allowances', () => {
    expect(() => calculateRingStripLength({ innerDiameterMm: 0, thicknessMm: 1 })).toThrow(RangeError);
    expect(() => calculateRingStripLength({
      innerDiameterMm: 18, thicknessMm: 1, jointAllowanceMm: -1,
    })).toThrow(RangeError);
    expect(() => calculateStripMass({
      lengthMm: 10, widthMm: 2, thicknessMm: 1, densityGPerCm3: 0,
    })).toThrow(RangeError);
    expect(() => calculateWireMass({
      diameterMm: -1, lengthMm: 20, densityGPerCm3: 10,
    })).toThrow(RangeError);
  });

  it('rejects a hollow tube with inner diameter not smaller than outer diameter', () => {
    expect(() => calculateHollowTubeMass({
      outerDiameterMm: 2, innerDiameterMm: 2,
      lengthMm: 20, densityGPerCm3: 10,
    })).toThrow(RangeError);
  });
});
