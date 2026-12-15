import { describe, expect, it } from 'vitest';
import {
  convertLength,
  formatLength,
  formatMyanmarRuler,
  lengthToNanometres,
  myanmarRulerToNanometres,
  nanometresToMyanmarRuler,
} from './measurementUnits';

describe('Myanmar goldsmith ruler', () => {
  it('uses 12 inches per foot, 16 pae per inch and 4 pyar per pae', () => {
    expect(myanmarRulerToNanometres({ feet: 1, inches: 0, pae: 0, pyar: 0 })).toBe(304_800_000n);
    expect(myanmarRulerToNanometres({ feet: 0, inches: 1, pae: 0, pyar: 0 })).toBe(25_400_000n);
    expect(myanmarRulerToNanometres({ feet: 0, inches: 0, pae: 1, pyar: 0 })).toBe(1_587_500n);
    expect(myanmarRulerToNanometres({ feet: 0, inches: 0, pae: 0, pyar: 1 })).toBe(396_875n);
  });

  it('converts the workshop example 3 inches 4 pae 2 pyar to 210 pyar', () => {
    const nm = myanmarRulerToNanometres({ feet: 0, inches: 3, pae: 4, pyar: 2 });
    const result = nanometresToMyanmarRuler(nm);
    expect(result.totalPyar).toBe(210n);
    expect(result.ruler).toEqual({ feet: 0, inches: 3, pae: 4, pyar: 2 });
    expect(result.rounded).toBe(false);
    expect(formatMyanmarRuler({ feet: 0, inches: 3, pae: 4, pyar: 2 })).toBe('0 ပေ 3 လက်မ 4 ပဲ 2 ပြား');
  });

  it('normalizes overflowing ruler subdivisions without changing length', () => {
    const normalized = nanometresToMyanmarRuler(
      myanmarRulerToNanometres({ feet: 0, inches: 12, pae: 16, pyar: 4 }),
    );
    expect(normalized.ruler).toEqual({ feet: 1, inches: 1, pae: 0, pyar: 0 });
  });

  it('rejects negative and fractional traditional ruler counts', () => {
    expect(() => myanmarRulerToNanometres({ feet: 0, inches: -1, pae: 0, pyar: 0 })).toThrow(RangeError);
    expect(() => myanmarRulerToNanometres({ feet: 0, inches: 0, pae: 0, pyar: 0.5 })).toThrow(RangeError);
  });
});

describe('international length conversion', () => {
  it('converts exact inch and metric reference lengths', () => {
    expect(lengthToNanometres('1', 'in')).toBe(25_400_000n);
    expect(lengthToNanometres('25.4', 'mm')).toBe(25_400_000n);
    expect(convertLength('1', 'in', 'mm', 1)).toBe('25.4');
    expect(convertLength('1', 'ft', 'in', 0)).toBe('12');
  });

  it('converts the Myanmar ruler tick to millimetres', () => {
    expect(formatLength(396_875n, 'mm', 6)).toBe('0.396875');
  });

  it('rounds only at the requested display precision', () => {
    expect(formatLength(1_234_567n, 'mm', 2)).toBe('1.23');
    expect(formatLength(1_234_567n, 'mm', 3)).toBe('1.235');
  });

  it('rejects malformed, negative and unsupported values', () => {
    expect(() => lengthToNanometres('-1', 'mm')).toThrow(RangeError);
    expect(() => lengthToNanometres('1e3', 'mm')).toThrow(RangeError);
    expect(() => formatLength(-1n, 'mm')).toThrow(RangeError);
  });
});
